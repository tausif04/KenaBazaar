from decimal import Decimal

from rest_framework import serializers

from accounts.validators import validate_image_file
from catalog.models import Category, ProductImage, ProductVariant
from catalog.serializers import ProductSerializer
from orders.models import OrderItem
from orders.services import STAGE

from .models import SellerProfile

MAX_STOCK = 1_000_000
MAX_IMAGES_PER_PRODUCT = 8


# ---------- profile / application ----------

class SellerApplySerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerProfile
        fields = ("shop_name", "slug", "phone", "status")
        # status/slug are shown in the response but can never be set by the client
        # (otherwise anyone could POST {"status": "approved"} and skip review).
        read_only_fields = ("slug", "status")

    def validate(self, attrs):
        if hasattr(self.context["request"].user, "seller_profile"):
            raise serializers.ValidationError("You already have a seller application.")
        return attrs


class SellerSummarySerializer(serializers.ModelSerializer):
    """Small read-only shape embedded in /auth/me/ so React can pick the right screen."""

    class Meta:
        model = SellerProfile
        # review_note is the staff-written reason behind a rejection/suspension;
        # it is only ever serialised for the seller's own /auth/me/.
        fields = ("shop_name", "slug", "status", "review_note")
        read_only_fields = fields


class SellerProfileSerializer(serializers.ModelSerializer):
    logo = serializers.ImageField(required=False, allow_null=True)
    # Ask to delete the current logo (a plain file field can't be "unset" from multipart form data).
    remove_logo = serializers.BooleanField(write_only=True, required=False, default=False)
    owner = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = (
            "shop_name", "slug", "phone", "description", "logo", "remove_logo",
            "status", "review_note", "created_at", "owner",
        )
        # Editable: shop_name, phone, description, logo. The slug stays stable so shop
        # URLs never break, and status is changed by staff only.
        read_only_fields = ("slug", "status", "review_note", "created_at")
        extra_kwargs = {"description": {"max_length": 500, "required": False}}

    def get_owner(self, profile):
        # Read-only here; the owner edits these through /api/account/profile/.
        return {"email": profile.user.email, "full_name": profile.user.full_name}

    def validate_logo(self, value):
        return validate_image_file(value) if value else value

    def update(self, instance, validated_data):
        remove = validated_data.pop("remove_logo", False)
        if remove and "logo" not in validated_data:
            validated_data["logo"] = None
        if "logo" in validated_data and instance.logo:
            instance.logo.delete(save=False)          # don't leave orphaned files in storage
        return super().update(instance, validated_data)


class ShopPublicSerializer(serializers.ModelSerializer):
    """What ANYONE may see about an approved shop: nothing private (no phone, no owner email)."""

    logo = serializers.ImageField(read_only=True)
    member_since = serializers.DateTimeField(source="created_at", read_only=True)
    product_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = SellerProfile
        fields = ("shop_name", "slug", "description", "logo", "member_since", "product_count")
        read_only_fields = fields


# ---------- staff review ----------

class AdminSellerSerializer(serializers.ModelSerializer):
    """What marketplace staff see about an application (owner details included)."""

    owner = serializers.SerializerMethodField()
    reviewed_by = serializers.EmailField(source="reviewed_by.email", read_only=True, default=None)
    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = SellerProfile
        fields = (
            "id", "shop_name", "slug", "phone", "status", "created_at",
            "owner", "product_count", "review_note", "reviewed_at", "reviewed_by",
        )
        read_only_fields = fields

    def get_owner(self, profile):
        return {"id": profile.user_id, "email": profile.user.email, "full_name": profile.user.full_name}


class ReviewDecisionSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class RejectDecisionSerializer(ReviewDecisionSerializer):
    # A rejection without a reason leaves the applicant with nothing to act on.
    note = serializers.CharField(max_length=500, allow_blank=False, trim_whitespace=True)


# ---------- products ----------

class SellerProductSerializer(ProductSerializer):
    # at least one category, or the product can never be found by category filter
    categories = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Category.objects.all(), allow_empty=False,
    )

    class Meta(ProductSerializer.Meta):
        # slug is generated by Product.save(); a client-chosen slug could squat
        # another product's URL.
        read_only_fields = ("slug", "created_at", "updated_at")

    def validate(self, attrs):
        regular = attrs.get("regular_price", getattr(self.instance, "regular_price", None))
        sale = attrs.get("sale_price", getattr(self.instance, "sale_price", None))
        if regular is not None and regular <= 0:
            raise serializers.ValidationError({"regular_price": "Must be greater than zero."})
        if sale is not None and regular is not None and sale >= regular:
            raise serializers.ValidationError(
                {"sale_price": "Sale price must be lower than the regular price."}
            )
        return attrs

    def create(self, validated_data):
        categories = validated_data.pop("categories")
        product = super(ProductSerializer, self).create(validated_data)  # ModelSerializer.create
        product.categories.set(categories)
        return product

    def update(self, instance, validated_data):
        categories = validated_data.pop("categories", None)
        instance = super(ProductSerializer, self).update(instance, validated_data)
        if categories is not None:
            instance.categories.set(categories)
        return instance


class SellerVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = ("id", "size", "color", "sku", "stock")
        extra_kwargs = {"stock": {"max_value": MAX_STOCK}}   # DB integer overflow would be a 500

    def validate(self, attrs):
        for key in ("size", "color"):
            if key in attrs:
                attrs[key] = (attrs[key] or "").strip() or None   # "" and null mean the same
        size = attrs.get("size", getattr(self.instance, "size", None))
        color = attrs.get("color", getattr(self.instance, "color", None))
        clash = ProductVariant.objects.filter(
            product=self.context["product"], size=size, color=color,
        )
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        # product is not a serializer field, so DRF's automatic unique_together
        # validator cannot see it; without this check the DB raises a 500.
        if clash.exists():
            raise serializers.ValidationError(
                "This product already has a variant with that size and color."
            )
        return attrs


class SellerImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ("id", "image", "alt_text", "is_primary")

    def validate_image(self, value):
        return validate_image_file(value)


# ---------- inventory ----------

class SellerInventorySerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = ProductVariant
        fields = ("id", "sku", "product_id", "product_name", "size", "color", "stock")
        read_only_fields = ("id", "sku", "size", "color")
        extra_kwargs = {"stock": {"max_value": MAX_STOCK}}


# ---------- orders ----------

class SellerOrderItemSerializer(serializers.ModelSerializer):
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = (
            "id", "product_name", "sku", "quantity", "price_at_purchase", "line_total",
            "fulfillment_status", "courier", "tracking_number", "shipped_at", "delivered_at",
        )
        read_only_fields = fields


class SellerOrderSerializer(serializers.Serializer):
    """What a seller may know about an order: where to ship it and their own lines.

    Deliberately absent: order.total (includes other sellers' items), the buyer's
    account/email, other sellers' items, payment identifiers.
    """

    id = serializers.IntegerField(read_only=True)
    created_at = serializers.DateTimeField(read_only=True)
    paid_at = serializers.DateTimeField(read_only=True)
    shipping_name = serializers.CharField(read_only=True)
    shipping_phone = serializers.CharField(read_only=True)
    shipping_address = serializers.CharField(read_only=True)
    items = SellerOrderItemSerializer(source="seller_items", many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()
    fulfillment_status = serializers.SerializerMethodField()

    def get_subtotal(self, order):
        return str(sum((i.line_total for i in order.seller_items), Decimal("0.00")))

    def get_fulfillment_status(self, order):
        statuses = [i.fulfillment_status for i in order.seller_items]
        return min(statuses, key=STAGE.__getitem__) if statuses else None


class FulfillmentUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["shipped", "delivered"])
    courier = serializers.CharField(max_length=50, required=False, allow_blank=True)
    tracking_number = serializers.CharField(max_length=100, required=False, allow_blank=True)

    def validate(self, attrs):
        if attrs["status"] == "shipped" and not attrs.get("courier", "").strip():
            raise serializers.ValidationError({"courier": "Courier is required when shipping."})
        return attrs
