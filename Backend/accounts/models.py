from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email is required")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)  # PBKDF2 hashing — never touch this yourself
        user.save()
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    avatar = models.ImageField(upload_to="avatars/", blank=True, null=True)

    objects = UserManager()

    USERNAME_FIELD = "email"   # what authenticate() looks up by
    REQUIRED_FIELDS = []        # extra fields prompted for `createsuperuser` — email+password already required

    def __str__(self):
        return self.email

MAX_ADDRESSES_PER_USER = 10

phone_validator = RegexValidator(r"^\+?[0-9]{7,15}$", "Enter a valid phone number (digits, optional leading +).")


class Address(models.Model):
    """A saved shipping address. Orders still SNAPSHOT the address text they were placed with
    (Order.shipping_*), so editing or deleting a saved address never rewrites history."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="addresses")
    label = models.CharField(max_length=40, blank=True, help_text="e.g. Home, Office")
    recipient_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20, validators=[phone_validator])
    address_line = models.CharField(max_length=255)
    city = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=10, blank=True)
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-is_default", "-created_at"]
        constraints = [
            # Same trick as ProductImage.is_primary: the DATABASE guarantees at most one default
            # per user, even if two requests race.
            models.UniqueConstraint(
                fields=["user"], condition=models.Q(is_default=True), name="one_default_address_per_user",
            )
        ]

    def __str__(self):
        return f"{self.recipient_name}, {self.city}"
