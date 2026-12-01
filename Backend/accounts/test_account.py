import io
from unittest.mock import patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from sellers.testing import User, auth, make_user

from .account_views import PasswordChangeThrottle
from .models import Address

MEMORY_STORAGE = {
    "default": {"BACKEND": "django.core.files.storage.InMemoryStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}


def img(name="a.png", fmt="PNG", ctype="image/png", size=(20, 20)):
    buf = io.BytesIO()
    Image.new("RGB", size, "blue").save(buf, fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type=ctype)


@override_settings(STORAGES=MEMORY_STORAGE)
class ProfileTests(APITestCase):
    URL = "/api/account/profile/"

    def setUp(self):
        self.user = make_user("p@kb.com")
        auth(self.client, self.user)

    def test_requires_login(self):
        self.client.credentials()
        self.assertEqual(self.client.get(self.URL).status_code, 401)

    def test_get_returns_own_profile(self):
        r = self.client.get(self.URL)
        self.assertEqual((r.status_code, r.data["email"]), (200, "p@kb.com"))
        self.assertNotIn("password", r.data)

    def test_update_name_but_never_email(self):
        r = self.client.patch(self.URL, {"full_name": "  New Name ", "email": "hacker@x.com"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual((self.user.full_name, self.user.email), ("New Name", "p@kb.com"))

    def test_blank_name_rejected(self):
        self.assertEqual(self.client.patch(self.URL, {"full_name": "   "}, format="json").status_code, 400)

    def test_avatar_upload_replace_and_remove(self):
        r = self.client.patch(self.URL, {"avatar": img()}, format="multipart")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["avatar"])
        self.user.refresh_from_db()
        first = self.user.avatar.name
        self.client.patch(self.URL, {"avatar": img("b.png")}, format="multipart")
        self.user.refresh_from_db()
        self.assertNotEqual(self.user.avatar.name, first)
        r = self.client.patch(self.URL, {"remove_avatar": "true"}, format="multipart")
        self.assertIsNone(r.data["avatar"])

    def test_avatar_must_be_a_real_allowed_image(self):
        bad = SimpleUploadedFile("x.png", b"not an image", content_type="image/png")
        self.assertEqual(self.client.patch(self.URL, {"avatar": bad}, format="multipart").status_code, 400)
        gif = img("x.gif", "GIF", "image/gif")
        self.assertEqual(self.client.patch(self.URL, {"avatar": gif}, format="multipart").status_code, 400)

    def test_avatar_size_limit(self):
        with patch("accounts.validators.MAX_IMAGE_BYTES", 10):
            r = self.client.patch(self.URL, {"avatar": img()}, format="multipart")
        self.assertEqual(r.status_code, 400)

    def test_put_and_post_not_allowed(self):
        self.assertEqual(self.client.put(self.URL, {}, format="json").status_code, 405)
        self.assertEqual(self.client.post(self.URL, {}, format="json").status_code, 405)


class ChangePasswordTests(APITestCase):
    URL = "/api/account/change-password/"
    NEW = "BrandNewPass#2026"

    def setUp(self):
        cache.clear()
        self.user = make_user("pw@kb.com")
        auth(self.client, self.user)

    def body(self, **over):
        data = {"current_password": "pass1234!", "new_password": self.NEW, "new_password2": self.NEW}
        data.update(over)
        return data

    def test_requires_login(self):
        self.client.credentials()
        self.assertEqual(self.client.post(self.URL, self.body(), format="json").status_code, 401)

    def test_success_changes_password_and_logs_out_everywhere(self):
        RefreshToken.for_user(self.user)
        RefreshToken.for_user(self.user)          # two "devices"
        r = self.client.post(self.URL, self.body(), format="json")
        self.assertEqual(r.status_code, 200)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password(self.NEW))
        self.assertEqual(
            BlacklistedToken.objects.filter(token__user=self.user).count(),
            OutstandingToken.objects.filter(user=self.user).count(),
        )
        self.assertGreaterEqual(OutstandingToken.objects.filter(user=self.user).count(), 2)
        self.assertIn("kenabazaar_refresh", r.cookies)           # cookie cleared in this browser
        self.client.credentials()
        ok = self.client.post("/api/auth/login/", {"email": "pw@kb.com", "password": self.NEW}, format="json")
        bad = self.client.post("/api/auth/login/", {"email": "pw@kb.com", "password": "pass1234!"}, format="json")
        self.assertEqual((ok.status_code, bad.status_code), (200, 401))

    def test_wrong_current_password(self):
        r = self.client.post(self.URL, self.body(current_password="nope"), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("current_password", r.data)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password("pass1234!"))

    def test_mismatch_weak_and_unchanged_passwords(self):
        self.assertIn("new_password2", self.client.post(self.URL, self.body(new_password2="x"), format="json").data)
        weak = self.client.post(self.URL, self.body(new_password="12345678", new_password2="12345678"), format="json")
        self.assertIn("new_password", weak.data)
        same = self.client.post(self.URL, self.body(new_password="pass1234!", new_password2="pass1234!"), format="json")
        self.assertIn("new_password", same.data)

    def test_throttled_after_too_many_attempts(self):
        with patch.object(PasswordChangeThrottle, "rate", "2/hour"):
            codes = [self.client.post(self.URL, self.body(current_password="nope"), format="json").status_code for _ in range(3)]
        self.assertEqual(codes, [400, 400, 429])


class AddressTests(APITestCase):
    URL = "/api/account/addresses/"

    def setUp(self):
        self.user = make_user("ad@kb.com")
        auth(self.client, self.user)

    def payload(self, **over):
        data = {"label": "Home", "recipient_name": "Rafi", "phone": "01712345678",
                "address_line": "House 1, Road 2", "city": "Dhaka", "postal_code": "1212"}
        data.update(over)
        return data

    def add(self, **over):
        return self.client.post(self.URL, self.payload(**over), format="json")

    def test_requires_login(self):
        self.client.credentials()
        self.assertEqual(self.client.get(self.URL).status_code, 401)

    def test_first_address_becomes_default_automatically(self):
        r = self.add()
        self.assertEqual((r.status_code, r.data["is_default"]), (201, True))
        self.assertFalse(self.add(label="Office").data["is_default"])

    def test_choosing_a_new_default_flips_the_old_one(self):
        a = self.add().data["id"]
        b = self.add(label="Office", is_default=True).data["id"]
        self.assertFalse(Address.objects.get(pk=a).is_default)
        self.assertTrue(Address.objects.get(pk=b).is_default)
        self.assertEqual(self.user.addresses.filter(is_default=True).count(), 1)

    def test_patch_makes_default_and_cannot_unset_the_only_default(self):
        a = self.add().data["id"]
        b = self.add(label="Office").data["id"]
        self.client.patch(f"{self.URL}{b}/", {"is_default": True}, format="json")
        self.assertTrue(Address.objects.get(pk=b).is_default)
        self.client.patch(f"{self.URL}{b}/", {"is_default": False}, format="json")   # ignored
        self.assertTrue(Address.objects.get(pk=b).is_default)
        self.assertFalse(Address.objects.get(pk=a).is_default)

    def test_deleting_the_default_promotes_another(self):
        a = self.add().data["id"]
        b = self.add(label="Office").data["id"]
        self.assertEqual(self.client.delete(f"{self.URL}{a}/").status_code, 204)
        self.assertTrue(Address.objects.get(pk=b).is_default)

    def test_list_is_only_mine_and_others_are_404(self):
        mine = self.add().data["id"]
        other = make_user("other@kb.com")
        theirs = Address.objects.create(user=other, recipient_name="X", phone="01700000000", address_line="a", city="c")
        self.assertEqual([a["id"] for a in self.client.get(self.URL).data], [mine])
        for method in ("get", "patch", "delete"):
            self.assertEqual(getattr(self.client, method)(f"{self.URL}{theirs.pk}/").status_code, 404, method)
        theirs.refresh_from_db()    # untouched

    def test_validation_and_limit(self):
        self.assertEqual(self.add(phone="abc").status_code, 400)
        self.assertEqual(self.add(recipient_name="").status_code, 400)
        self.assertEqual(self.add(city="").status_code, 400)
        for _ in range(10):
            self.assertEqual(self.add().status_code, 201)
        self.assertEqual(self.add().status_code, 400)       # the 11th is refused

    def test_user_cannot_be_reassigned_through_payload(self):
        other = make_user("o2@kb.com")
        r = self.add(user=other.pk)
        self.assertEqual(r.status_code, 201)
        self.assertEqual(Address.objects.get(pk=r.data["id"]).user, self.user)
