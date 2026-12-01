from django.db import transaction
from rest_framework import generics, permissions, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

from .models import Address
from .serializers import AddressSerializer, ChangePasswordSerializer, ProfileSerializer
from .views import clear_refresh_cookie


class ProfileView(generics.RetrieveUpdateAPIView):
    """The signed-in user's own name and picture. Used by customers AND sellers (owner details)."""

    serializer_class = ProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]   # avatar upload is multipart
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user        # never an id from the URL: nobody can edit someone else's profile


class PasswordChangeThrottle(UserRateThrottle):
    """10 attempts/hour per user. Self-contained (rate defined here, not in settings.py) so the
    endpoint can't break because a settings entry is missing."""

    scope = "password_change"
    rate = "10/hour"


class ChangePasswordView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [PasswordChangeThrottle]    # slows down anyone guessing the current password

    @transaction.atomic
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])   # hashed by Django, never by us
        user.save(update_fields=["password"])
        # Log the account out everywhere: a stolen refresh token must not survive a password change.
        # (Already-issued access tokens still work until they expire, at most 15 minutes.)
        for token in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=token)
        response = Response({"detail": "Password changed. Please sign in again."}, status=status.HTTP_200_OK)
        clear_refresh_cookie(response)
        return response


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None            # capped at 10 per user, so the whole list is small

    def get_queryset(self):
        # Scoped to the requester: someone else's address id is simply a 404 (no IDOR).
        if getattr(self, "swagger_fake_view", False):
            return Address.objects.none()
        return Address.objects.filter(user=self.request.user)

    @transaction.atomic
    def perform_destroy(self, instance):
        was_default = instance.is_default
        user = instance.user
        instance.delete()
        if was_default:                # promote the newest remaining address so a default always exists
            nxt = user.addresses.order_by("-created_at").first()
            if nxt:
                nxt.is_default = True
                nxt.save(update_fields=["is_default"])
