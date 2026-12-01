from django.urls import path
from rest_framework.routers import DefaultRouter

from .account_views import AddressViewSet, ChangePasswordView, ProfileView

from .views import (
    CurrentUserView,
    CsrfTokenView,
    LoginView,
    LogoutView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RefreshCookieView,
    RegisterView,
)

router = DefaultRouter()
router.register("account/addresses", AddressViewSet, basename="account-address")

urlpatterns = [
    path("account/profile/", ProfileView.as_view(), name="account-profile"),
    path("account/change-password/", ChangePasswordView.as_view(), name="account-change-password"),
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", RefreshCookieView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", CurrentUserView.as_view(), name="auth-me"),
    path("auth/csrf/", CsrfTokenView.as_view(), name="auth-csrf"),
    path("auth/password-reset/", PasswordResetRequestView.as_view(), name="auth-password-reset"),
    path(
        "auth/password-reset/confirm/<uidb64>/<token>/",
        PasswordResetConfirmView.as_view(),
        name="auth-password-reset-confirm",
    ),
]

urlpatterns += router.urls
