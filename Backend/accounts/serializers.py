from django.contrib.auth import get_user_model, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import MAX_ADDRESSES_PER_USER, Address
from .validators import validate_image_file

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)
    password2 = serializers.CharField(write_only=True, label="Confirm password")

    class Meta:
        model = User
        fields = ["email", "full_name", "password", "password2"]

    def validate(self, data):
        if data["password"] != data["password2"]:
            raise serializers.ValidationError({"password2": "Passwords do not match."})
        try:
            password_validation.validate_password(data["password"])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)}) from exc
        return data

    def create(self, validated_data):
        validated_data.pop("password2")
        return User.objects.create_user(**validated_data)


class ProfileSerializer(serializers.ModelSerializer):
    avatar = serializers.ImageField(required=False, allow_null=True)
    remove_avatar = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = User
        fields = ("id", "email", "full_name", "avatar", "remove_avatar")
        read_only_fields = ("id", "email")   # email is the login identity: changing it needs re-verification

    def validate_full_name(self, value):
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Name can't be empty.")
        return value

    def validate_avatar(self, value):
        return validate_image_file(value) if value else value

    def update(self, instance, validated_data):
        remove = validated_data.pop("remove_avatar", False)
        if remove and "avatar" not in validated_data:
            validated_data["avatar"] = None
        if "avatar" in validated_data and instance.avatar:
            instance.avatar.delete(save=False)     # no orphaned files in storage
        return super().update(instance, validated_data)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)
    new_password2 = serializers.CharField(write_only=True, label="Confirm new password")

    def validate_current_password(self, value):
        # Proves it's really the account owner (not someone at an unlocked laptop or with a stolen token).
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, data):
        if data["new_password"] != data["new_password2"]:
            raise serializers.ValidationError({"new_password2": "Passwords do not match."})
        if data["new_password"] == data["current_password"]:
            raise serializers.ValidationError({"new_password": "Choose a password you haven't used just now."})
        try:
            # user=... also runs the "too similar to your email/name" validator.
            password_validation.validate_password(data["new_password"], user=self.context["request"].user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)}) from exc
        return data


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ("id", "label", "recipient_name", "phone", "address_line", "city", "postal_code", "is_default", "created_at")
        read_only_fields = ("id", "created_at")

    def validate(self, attrs):
        if self.instance is None:
            user = self.context["request"].user
            if user.addresses.count() >= MAX_ADDRESSES_PER_USER:
                raise serializers.ValidationError(f"You can save up to {MAX_ADDRESSES_PER_USER} addresses.")
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = self.context["request"].user
        # The very first address is the default automatically.
        if not user.addresses.exists():
            validated_data["is_default"] = True
        elif validated_data.get("is_default"):
            user.addresses.filter(is_default=True).update(is_default=False)
        return Address.objects.create(user=user, **validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        if validated_data.get("is_default"):
            instance.user.addresses.filter(is_default=True).exclude(pk=instance.pk).update(is_default=False)
        elif validated_data.get("is_default") is False and instance.is_default:
            # Unsetting the default directly would leave none; make a default by choosing another one.
            validated_data.pop("is_default")
        return super().update(instance, validated_data)
