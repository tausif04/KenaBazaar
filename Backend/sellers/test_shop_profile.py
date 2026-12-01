import io

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from catalog.models import Product

from .models import SellerProfile
from .testing import auth, make_seller

P = SellerProfile.Status
MEMORY_STORAGE = {
    "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}


def png(name="logo.png"):
    buf = io.BytesIO()
    Image.new("RGB", (20, 20), "green").save(buf, "PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(STORAGES=MEMORY_STORAGE)
class ShopProfileTests(APITestCase):
    URL = "/api/seller/profile/"

    def setUp(self):
        self.user, self.shop = make_seller("own@kb.com", "My Shop")
        self.user.full_name = "Owner Name"
        self.user.save()
        auth(self.client, self.user)

    def test_get_includes_new_fields_and_owner(self):
        r = self.client.get(self.URL)
        self.assertEqual(r.data["owner"], {"email": "own@kb.com", "full_name": "Owner Name"})
        self.assertIn("description", r.data)
        self.assertIsNone(r.data["logo"])

    def test_update_description(self):
        r = self.client.patch(self.URL, {"description": "Modest fashion from Dhaka."}, format="json")
        self.assertEqual(r.status_code, 200)
        self.shop.refresh_from_db()
        self.assertEqual(self.shop.description, "Modest fashion from Dhaka.")

    def test_description_limit(self):
        self.assertEqual(self.client.patch(self.URL, {"description": "x" * 501}, format="json").status_code, 400)

    def test_logo_upload_replace_remove(self):
        r = self.client.patch(self.URL, {"logo": png()}, format="multipart")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["logo"])
        self.assertEqual(self.client.patch(self.URL, {"shop_name": "Renamed"}, format="multipart").status_code, 200)
        self.shop.refresh_from_db()
        self.assertTrue(self.shop.logo)                 # an unrelated edit must not wipe the logo
        r = self.client.patch(self.URL, {"remove_logo": "true"}, format="multipart")
        self.assertIsNone(r.data["logo"])

    def test_logo_must_be_a_real_image(self):
        bad = SimpleUploadedFile("l.png", b"nope", content_type="image/png")
        self.assertEqual(self.client.patch(self.URL, {"logo": bad}, format="multipart").status_code, 400)

    def test_status_and_slug_still_read_only(self):
        self.client.patch(self.URL, {"status": "suspended", "slug": "hijack"}, format="json")
        self.shop.refresh_from_db()
        self.assertEqual((self.shop.status, self.shop.slug), (P.APPROVED, "my-shop"))


class PublicShopTests(APITestCase):
    def test_approved_shop_is_public_without_login_and_leaks_nothing_private(self):
        _, shop = make_seller("a@kb.com", "Open Shop")
        shop.phone, shop.description = "01700000000", "Hello"
        shop.save()
        r = self.client.get(f"/api/shops/{shop.slug}/")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["description"], "Hello")
        self.assertNotIn("phone", r.data)
        self.assertNotIn("a@kb.com", str(r.data))

    def test_non_approved_shops_are_404(self):
        for i, status in enumerate((P.PENDING, P.REJECTED, P.SUSPENDED)):
            _, shop = make_seller(f"s{i}@kb.com", f"Shop {i}", status)
            self.assertEqual(self.client.get(f"/api/shops/{shop.slug}/").status_code, 404, status)

    def test_unknown_slug_404(self):
        self.assertEqual(self.client.get("/api/shops/nope/").status_code, 404)

    def test_product_count_only_counts_active_products(self):
        _, shop = make_seller("c@kb.com", "Counter")
        Product.objects.create(name="A", regular_price="10.00", seller=shop, is_active=True)
        Product.objects.create(name="B", regular_price="10.00", seller=shop, is_active=False)
        self.assertEqual(self.client.get(f"/api/shops/{shop.slug}/").data["product_count"], 1)
