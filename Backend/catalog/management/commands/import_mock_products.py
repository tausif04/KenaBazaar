"""Import fictional Mock.shop products into the KenaBazaar demo catalog."""

from __future__ import annotations

import hashlib
import os
import re
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction
from django.utils.text import slugify

from catalog.integrations.mockshop import (
    MockShopAPIError,
    download_product_image,
    fetch_products,
    validate_store_domain,
)
from catalog.models import Category, Product, ProductImage, ProductVariant
from sellers.models import SellerProfile


DEMO_SHOP_NAME = "KenaBazaar Demo Store"
CENT = Decimal("0.01")


def stable_hash(value: str, length: int = 10) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()[:length].upper()


def make_product_slug(store_domain: str, product: dict) -> str:
    store_label = store_domain.split(".")[0][:30]
    handle = slugify(product.get("handle") or product.get("title") or "product")
    suffix = stable_hash(product.get("id") or handle, 12).lower()
    prefix = f"mock-{store_label}-"
    handle_limit = max(1, 220 - len(prefix) - len(suffix) - 1)
    return f"{prefix}{handle[:handle_limit]}-{suffix}"


def make_sku(store_domain: str, variant: dict) -> str:
    store_label = re.sub(r"[^A-Z0-9]", "", store_domain.split(".")[0].upper())[:5]
    return f"MCK-{store_label}-{stable_hash(variant.get('id') or variant.get('title', 'variant'), 20)}"


def to_bdt(amount: str, currency: str, usd_to_bdt: Decimal) -> Decimal:
    try:
        source_amount = Decimal(str(amount))
    except (InvalidOperation, TypeError) as exc:
        raise ValueError(f"Invalid product price: {amount!r}") from exc

    if source_amount <= 0:
        raise ValueError("Product price must be greater than zero.")

    if currency == "USD":
        converted = source_amount * usd_to_bdt
    elif currency == "BDT":
        converted = source_amount
    else:
        raise ValueError(
            f"Unsupported source currency {currency!r}; this importer supports USD or BDT."
        )
    return converted.quantize(CENT, rounding=ROUND_HALF_UP)


def get_variant_options(variant: dict) -> tuple[str | None, str | None]:
    options = {
        (option.get("name") or "").strip().lower(): (option.get("value") or "").strip()
        for option in variant.get("selectedOptions", [])
    }
    size = options.get("size")
    color = options.get("color")
    if size in (None, "", "Default Title"):
        size = None
    if color in (None, "", "Default Title"):
        color = None
    return (size[:20] if size else None, color[:30] if color else None)


class Command(BaseCommand):
    help = "Import fictional products from a Mock.shop Storefront API into KenaBazaar."

    def add_arguments(self, parser):
        parser.add_argument(
            "--store",
            default=os.getenv("MOCKSHOP_STORE_DOMAIN", "apparel.mock.shop"),
            help="Mock.shop domain (default: apparel.mock.shop).",
        )
        parser.add_argument("--limit", type=int, default=20)
        parser.add_argument(
            "--seller-username",
            required=True,
            help="Existing Django username that will own the demo store.",
        )
        parser.add_argument(
            "--usd-to-bdt",
            default=os.getenv("MOCKSHOP_USD_TO_BDT"),
            help="Conversion rate; may also be set with MOCKSHOP_USD_TO_BDT.",
        )
        parser.add_argument("--demo-stock", type=int, default=10)
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Fetch and validate products without writing to the database or Cloudinary.",
        )

    def handle(self, *args, **options):
        try:
            store_domain = validate_store_domain(options["store"])
        except ValueError as exc:
            raise CommandError(str(exc)) from exc

        if not 1 <= options["limit"] <= 250:
            raise CommandError("--limit must be between 1 and 250.")
        if options["demo_stock"] < 0:
            raise CommandError("--demo-stock cannot be negative.")
        if not options["usd_to_bdt"]:
            raise CommandError(
                "Set MOCKSHOP_USD_TO_BDT in your environment or pass --usd-to-bdt. "
                "Use a current rate from a source you trust."
            )
        try:
            usd_to_bdt = Decimal(str(options["usd_to_bdt"]))
        except InvalidOperation as exc:
            raise CommandError("--usd-to-bdt must be a valid decimal number.") from exc
        if usd_to_bdt <= 0:
            raise CommandError("--usd-to-bdt must be greater than zero.")

        seller = self.get_demo_seller(
            options["seller_username"], create=not options["dry_run"]
        )
        seller_label = seller.shop_name if seller else DEMO_SHOP_NAME + " (would be created)"
        self.stdout.write(
            f"Store: {store_domain} | Seller: {seller_label} | "
            f"USD/BDT: {usd_to_bdt} | Limit: {options['limit']}"
        )
        if options["dry_run"]:
            self.stdout.write(self.style.WARNING("DRY RUN: no database or image changes will be made."))

        imported = skipped = failed = 0
        try:
            products = fetch_products(store_domain, options["limit"])
            for source_product in products:
                try:
                    outcome = self.import_one_product(
                        source_product=source_product,
                        store_domain=store_domain,
                        seller=seller,
                        usd_to_bdt=usd_to_bdt,
                        demo_stock=options["demo_stock"],
                        dry_run=options["dry_run"],
                    )
                    if outcome == "imported":
                        imported += 1
                    else:
                        skipped += 1
                except (ValueError, IntegrityError) as exc:
                    failed += 1
                    self.stderr.write(
                        self.style.ERROR(
                            f"Failed: {source_product.get('title', 'Untitled')}: {exc}"
                        )
                    )
        except MockShopAPIError as exc:
            raise CommandError(str(exc)) from exc

        self.stdout.write(
            self.style.SUCCESS(
                f"Finished. Imported/validated: {imported}; skipped: {skipped}; failed: {failed}."
            )
        )

    def get_demo_seller(self, username: str, create: bool = True):
        User = get_user_model()
        try:
            user = User.objects.get(**{User.USERNAME_FIELD: username})
        except User.DoesNotExist as exc:
            raise CommandError(
                f"User {username!r} does not exist. Create the user first, then retry."
            ) from exc

        profile = SellerProfile.objects.filter(user=user).first()
        if profile:
            if profile.shop_name != DEMO_SHOP_NAME:
                raise CommandError(
                    f"{username!r} already owns shop {profile.shop_name!r}. "
                    "Choose a dedicated user for the demo store."
                )
            if profile.status != SellerProfile.Status.APPROVED:
                raise CommandError(
                    "The demo seller exists but is not approved. Approve it explicitly "
                    "through your seller/admin workflow before importing."
                )
            return profile

        if not create:
            return None

        try:
            return SellerProfile.objects.create(
                user=user,
                shop_name=DEMO_SHOP_NAME,
                status=SellerProfile.Status.APPROVED,
            )
        except IntegrityError as exc:
            raise CommandError(
                f"Could not create {DEMO_SHOP_NAME!r}; that shop name may already be taken."
            ) from exc

    def import_one_product(
        self, source_product, store_domain, seller, usd_to_bdt, demo_stock, dry_run
    ):
        title = (source_product.get("title") or "").strip()
        if not title:
            raise ValueError("Product has no title.")

        price_data = (source_product.get("priceRange") or {}).get("minVariantPrice") or {}
        price = to_bdt(price_data.get("amount"), price_data.get("currencyCode"), usd_to_bdt)

        variants_connection = source_product.get("variants") or {}
        if (variants_connection.get("pageInfo") or {}).get("hasNextPage"):
            raise ValueError("Product has more than 100 variants; refusing a partial import.")
        variants = variants_connection.get("nodes") or []
        if not variants:
            raise ValueError("Product has no variants.")

        # ProductVariant has no price field. Import only products whose variants all
        # share one price; otherwise cart/checkout could charge the wrong amount.
        for variant in variants:
            variant_price = variant.get("price") or {}
            variant_bdt = to_bdt(
                variant_price.get("amount"),
                variant_price.get("currencyCode"),
                usd_to_bdt,
            )
            if variant_bdt != price:
                raise ValueError(
                    "Variant prices differ, but this schema stores price on Product, not ProductVariant."
                )

        slug = make_product_slug(store_domain, source_product)
        if Product.objects.filter(slug=slug).exists():
            self.stdout.write(f"Skipped existing product: {title}")
            return "skipped"

        category_name = (source_product.get("productType") or "Mock.shop Imports").strip()
        category_name = category_name[:100] or "Mock.shop Imports"
        images_connection = source_product.get("images") or {}
        source_images = images_connection.get("nodes") or []
        featured = source_product.get("featuredImage")
        if featured and featured.get("url"):
            source_images = [featured] + [
                image for image in source_images
                if image.get("url") != featured.get("url")
            ]
        source_images = source_images[:10]

        if dry_run:
            self.stdout.write(
                f"Would import: {title} | BDT {price} | "
                f"{len(variants)} variant(s) | {len(source_images)} image(s)"
            )
            return "imported"

        # Download before opening the database transaction so network latency does
        # not hold database locks. Unsupported/unavailable images are non-fatal.
        downloaded_images = []
        for image in source_images:
            image_url = image.get("url")
            if not image_url:
                continue
            try:
                content, extension = download_product_image(image_url)
                filename = f"{stable_hash(image_url, 20).lower()}{extension}"
                downloaded_images.append(
                    (filename, content, (image.get("altText") or title)[:150])
                )
            except ValueError as exc:
                self.stderr.write(self.style.WARNING(f"Image skipped for {title}: {exc}"))

        with transaction.atomic():
            category, _ = Category.objects.get_or_create(name=category_name)
            product = Product.objects.create(
                name=title[:200],
                slug=slug,
                description=(source_product.get("description") or "")[:10000],
                regular_price=price,
                sale_price=None,
                seller=seller,
                is_active=True,
            )
            product.categories.add(category)

            for variant in variants:
                size, color = get_variant_options(variant)
                ProductVariant.objects.create(
                    product=product,
                    size=size,
                    color=color,
                    sku=make_sku(store_domain, variant),
                    stock=demo_stock if variant.get("availableForSale") else 0,
                )

            for index, (filename, content, alt_text) in enumerate(downloaded_images):
                product_image = ProductImage(
                    product=product,
                    alt_text=alt_text,
                    is_primary=(index == 0),
                )
                product_image.image.save(filename, ContentFile(content), save=False)
                product_image.save()

        self.stdout.write(self.style.SUCCESS(f"Imported: {title} (BDT {price})"))
        return "imported"
