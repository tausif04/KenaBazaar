"""Import fictional DummyJSON products into the KenaBazaar demo catalog."""
from __future__ import annotations

import hashlib
import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction
from django.utils.text import slugify

from catalog.integrations.dummyjson import (
    DummyJSONAPIError,
    download_product_image,
    fetch_products,
)
from catalog.models import Category, Product, ProductImage, ProductVariant
from sellers.models import SellerProfile

DEMO_SHOP_NAME = "KenaBazaar Demo Store"
FASHION_CATEGORIES = {
    "mens-shirts",
    "mens-shoes",
    "mens-watches",
    "tops",
    "womens-bags",
    "womens-dresses",
    "womens-jewellery",
    "womens-shoes",
    "womens-watches",
    "sunglasses",
}

CENT = Decimal("0.01")


def stable_hash(value: str, length: int = 12) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:length].upper()


def to_bdt(amount, usd_to_bdt: Decimal) -> Decimal:
    try:
        source_amount = Decimal(str(amount))
    except (InvalidOperation, TypeError) as exc:
        raise ValueError(f"Invalid product price: {amount!r}") from exc
    if source_amount <= 0:
        raise ValueError("Product price must be greater than zero.")
    return (source_amount * usd_to_bdt).quantize(CENT, rounding=ROUND_HALF_UP)


def make_product_slug(product: dict) -> str:
    product_id = str(product.get("id") or "")
    title = slugify(product.get("title") or "product")
    suffix = stable_hash(f"dummyjson:{product_id}", 12).lower()
    prefix = "dummyjson-"
    title = title[: max(1, 220 - len(prefix) - len(suffix) - 1)]
    return f"{prefix}{title}-{suffix}"


def make_sku(product: dict) -> str:
    source_sku = re.sub(r"[^A-Za-z0-9-]", "", str(product.get("sku") or ""))
    if source_sku:
        return f"DJ-{source_sku}"[:50]
    return f"DJ-{stable_hash(str(product.get('id') or product.get('title')), 24)}"


class Command(BaseCommand):
    help = "Import fictional products from DummyJSON into KenaBazaar."

    def add_arguments(self, parser):
        parser.add_argument(
                            "--limit",
                            type=int,
                            default=100,
                            help="Number of API products to scan (1-100).",
                        )
        parser.add_argument("--skip", type=int, default=0, help="Number of API products to skip (pagination).")
        parser.add_argument("--seller-username", required=True, help="Existing Django username that owns the demo store.")
        parser.add_argument("--usd-to-bdt", required=True, help="USD-to-BDT conversion rate; verify a current rate before importing.")
        parser.add_argument("--demo-stock", type=int, default=None, help="Override API stock for every imported variant.")
        parser.add_argument("--dry-run", action="store_true", help="Fetch and validate without database or image changes.")

    def handle(self, *args, **options):
        if not 1 <= options["limit"] <= 100:
            raise CommandError("--limit must be between 1 and 100.")
        if options["skip"] < 0:
            raise CommandError("--skip cannot be negative.")
        if options["demo_stock"] is not None and options["demo_stock"] < 0: 
            raise CommandError("--demo-stock cannot be negative.")
        try:
            usd_to_bdt = Decimal(str(options["usd_to_bdt"]))
        except ValidOperation as exc:
            raise CommandError("--usd-to-bdt must be a valid decimal number.") from exc
        if usd_to_bdt <= 0:
            raise CommandError("--usd-to-bdt must be greater than zero.")

        seller = self.get_demo_seller(options["seller_username"], create=not options["dry_run"])
        seller_label = seller.shop_name if seller else f"{DEMO_SHOP_NAME} (would be created)"
        self.stdout.write(
            f"Source: DummyJSON | Seller: {seller_label} | USD/BDT: {usd_to_bdt} | "
            f"Limit: {options['limit']} | Skip: {options['skip']}"
        )
        if options["dry_run"]:
            self.stdout.write(self.style.WARNING("DRY RUN: no database or image changes will be made."))

        try:
            products, total = fetch_products(options["limit"], options["skip"])
        except (DummyJSONAPIError, ValueError) as exc:
            raise CommandError(str(exc)) from exc

        imported = skipped = failed = 0
        for source_product in products:
            try:
                outcome = self.import_one_product(
                    source_product, seller, usd_to_bdt, options["demo_stock"], options["dry_run"]
                )
                if outcome == "imported":
                    imported += 1
                else:
                    skipped += 1
            except (ValueError, IntegrityError) as exc:
                failed += 1
                self.stderr.write(self.style.ERROR(
                    f"Failed: {source_product.get('title', 'Untitled')}: {exc}"
                ))

        self.stdout.write(self.style.SUCCESS(
            f"Finished. Imported/validated: {imported}; skipped: {skipped}; failed: {failed}. "
            f"DummyJSON reports {total} products in total."
        ))

    def get_demo_seller(self, username: str, create: bool = True):
        User = get_user_model()
        try:
            user = User.objects.get(**{User.USERNAME_FIELD: username})
        except User.DoesNotExist as exc:
            raise CommandError(f"User {username!r} does not exist. Create the user first.") from exc

        profile = SellerProfile.objects.filter(user=user).first()
        if profile:
            if profile.shop_name != DEMO_SHOP_NAME:
                raise CommandError(
                    f"{username!r} already owns shop {profile.shop_name!r}. "
                    "Choose a dedicated user for the demo store."
                )
            if profile.status != SellerProfile.Status.APPROVED:
                raise CommandError("The demo seller exists but is not approved. Approve it through your seller/admin workflow.")
            return profile
        if not create:
            return None
        try:
            return SellerProfile.objects.create(
                user=user, shop_name=DEMO_SHOP_NAME, status=SellerProfile.Status.APPROVED
            )
        except IntegrityError as exc:
            raise CommandError(f"Could not create {DEMO_SHOP_NAME!r}; that shop name may already be taken.") from exc

    def import_one_product(self, source, seller, usd_to_bdt, demo_stock, dry_run):
        title = (source.get("title") or "").strip()
        if not title:
            raise ValueError("Product has no title.")
        product_id = source.get("id")
        if product_id is None:
            raise ValueError("Product has no DummyJSON ID.")

        price = to_bdt(source.get("price"), usd_to_bdt)
        discount = Decimal(str(source.get("discountPercentage") or "0"))
        sale_price = None
        if 0 < discount < 100:
            sale_price = (price * (Decimal("1") - discount / Decimal("100"))).quantize(
                CENT, rounding=ROUND_HALF_UP
            )
            if sale_price <= 0:
                sale_price = None

        slug = make_product_slug(source)
        if Product.objects.filter(slug=slug).exists():
            self.stdout.write(f"Skipped existing product: {title}")
            return "skipped"

        category_name = (source.get("category") or "DummyJSON Imports").replace("-", " ").title()[:100]
        images = source.get("images") or []
        thumbnail = source.get("thumbnail")
        source_images = []
        if thumbnail:
            source_images.append(thumbnail)
        source_images.extend(url for url in images if url and url not in source_images)
        source_images = source_images[:10]
        stock = demo_stock if demo_stock is not None else max(0, int(source.get("stock") or 0))

        if dry_run:
            self.stdout.write(
                f"Would import: {title} | BDT {price} | category: {category_name} | "
                f"stock: {stock} | {len(source_images)} image(s)"
            )
            return "imported"

        downloaded_images = []
        for image_url in source_images:
            try:
                content, extension = download_product_image(image_url)
                filename = f"{stable_hash(image_url, 20).lower()}{extension}"
                downloaded_images.append((filename, content, title[:150]))
            except ValueError as exc:
                self.stderr.write(self.style.WARNING(f"Image skipped for {title}: {exc}"))

        with transaction.atomic():
            category, _ = Category.objects.get_or_create(name=category_name)
            product = Product.objects.create(
                name=title[:200],
                slug=slug,
                description=(source.get("description") or "")[:10000],
                regular_price=price,
                sale_price=sale_price,
                seller=seller,
                is_active=True,
            )
            product.categories.add(category)

            # DummyJSON does not provide purchasable size/color variants. Create one
            # default variant so KenaBazaar's existing cart/checkout schema can use it.
            ProductVariant.objects.create(
                product=product,
                size=None,
                color=None,
                sku=make_sku(source),
                stock=stock,
            )

            for index, (filename, content, alt_text) in enumerate(downloaded_images):
                image = ProductImage(
                    product=product,
                    alt_text=alt_text,
                    is_primary=(index == 0),
                )
                image.image.save(filename, ContentFile(content), save=False)
                image.save()

        self.stdout.write(self.style.SUCCESS(f"Imported: {title} (BDT {price})"))
        return "imported"
