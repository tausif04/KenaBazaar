from django.test import TestCase
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from cart.models import Cart, CartItem
from catalog.models import Product, ProductVariant
from orders.models import Order
from orders.services import create_order_from_cart

from .models import SellerProfile
from .testing import auth, make_seller, make_user

SHIP = {"shipping_name": "A", "shipping_phone": "1", "shipping_address": "Dhaka"}


def product(shop, name, active=True):
    p = Product.objects.create(name=name, regular_price=100, seller=shop, is_active=active)
    v = ProductVariant.objects.create(product=p, sku=name.upper().replace(" ", "-"), stock=5)
    return p, v


class PublicCatalogVisibilityTests(APITestCase):
    def setUp(self):
        self.shops = {s: make_seller(f"{s}@kb.com", f"Shop {s}", s)[1] for s in ("approved", "pending", "suspended")}
        for status, shop in self.shops.items():
            product(shop, f"{status} item")
        product(self.shops["approved"], "hidden item", active=False)

    def names(self):
        return {p["name"] for p in self.client.get("/api/products/").data["results"]}

    def test_only_active_products_of_approved_shops_are_listed(self):
        self.assertEqual(self.names(), {"approved item"})

    def test_hidden_shops_products_are_404_on_the_detail_page_too(self):
        for name in ("pending item", "suspended item", "hidden item"):
            pid = Product.objects.get(name=name).id
            self.assertEqual(self.client.get(f"/api/products/{pid}/").status_code, 404, name)

    def test_suspending_and_reinstating_a_shop_toggles_its_products(self):
        shop = self.shops["approved"]
        SellerProfile.objects.filter(pk=shop.pk).update(status="suspended")
        self.assertEqual(self.names(), set())
        SellerProfile.objects.filter(pk=shop.pk).update(status="approved")
        self.assertEqual(self.names(), {"approved item"})

    def test_search_cannot_reveal_hidden_products(self):
        self.assertEqual(self.client.get("/api/products/?search=suspended").data["count"], 0)


class CartAndWishlistAvailabilityTests(APITestCase):
    def setUp(self):
        self.good_shop = make_seller("g@kb.com", "Good", "approved")[1]
        self.bad_shop = make_seller("b@kb.com", "Bad", "suspended")[1]
        self.good_p, self.good_v = product(self.good_shop, "good item")
        self.bad_p, self.bad_v = product(self.bad_shop, "bad item")
        self.hidden_p, self.hidden_v = product(self.good_shop, "off item", active=False)

    def test_guest_can_add_an_available_variant(self):
        r = self.client.post("/api/cart/items/", {"variant_id": self.good_v.id, "quantity": 1})
        self.assertEqual(r.status_code, 201, r.data)

    def test_cannot_add_a_suspended_shops_variant(self):
        r = self.client.post("/api/cart/items/", {"variant_id": self.bad_v.id, "quantity": 1})
        self.assertEqual(r.status_code, 400)
        self.assertIn("no longer available", str(r.data))

    def test_cannot_add_a_deactivated_product(self):
        r = self.client.post("/api/cart/items/", {"variant_id": self.hidden_v.id, "quantity": 1})
        self.assertEqual(r.status_code, 400)

    def test_cannot_wishlist_an_unavailable_product(self):
        auth(self.client, make_user("c@kb.com"))
        self.assertEqual(self.client.post("/api/wishlist/", {"product_id": self.bad_p.id}).status_code, 400)
        self.assertEqual(self.client.post("/api/wishlist/", {"product_id": self.good_p.id}).status_code, 201)


class CheckoutAvailabilityTests(TestCase):
    def setUp(self):
        self.shop = make_seller("s@kb.com", "Shop", "approved")[1]
        self.buyer = make_user("buyer@kb.com")
        _, self.variant = product(self.shop, "Black Abaya")
        CartItem.objects.create(cart=Cart.objects.create(user=self.buyer), variant=self.variant, quantity=1)

    def test_checkout_works_while_the_shop_is_approved(self):
        self.assertEqual(create_order_from_cart(self.buyer, SHIP).items.count(), 1)

    def test_checkout_is_refused_if_the_shop_was_suspended_after_carting(self):
        SellerProfile.objects.filter(pk=self.shop.pk).update(status="suspended")
        with self.assertRaises(ValidationError) as ctx:
            create_order_from_cart(self.buyer, SHIP)
        self.assertIn("Black Abaya", str(ctx.exception.detail))
        self.assertEqual(Order.objects.count(), 0)          # nothing was created

    def test_checkout_is_refused_if_the_product_was_hidden_after_carting(self):
        Product.objects.update(is_active=False)
        with self.assertRaises(ValidationError):
            create_order_from_cart(self.buyer, SHIP)
