from django.contrib import admin, messages

from .models import SellerProfile
from .services import InvalidTransition, queue_status_email, review_seller


@admin.register(SellerProfile)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = ("shop_name", "user", "status", "created_at", "reviewed_at")
    list_filter = ("status",)
    search_fields = ("shop_name", "user__email")   # also powers the Product seller picker
    list_select_related = ("user",)  # avoids one user query per row (N+1)
    readonly_fields = ("reviewed_by", "reviewed_at")
    actions = ["approve_sellers", "suspend_sellers"]

    def _bulk_review(self, request, queryset, action_name, label, level):
        """Same code path as the React staff panel: lock, validate transition, audit, email."""
        done = skipped = 0
        for pk in queryset.values_list("pk", flat=True):
            try:
                review_seller(pk, action_name, request.user)
                done += 1
            except InvalidTransition:
                skipped += 1
        self.message_user(request, f"{done} seller(s) {label}.", level)
        if skipped:
            self.message_user(
                request, f"{skipped} skipped: not allowed from their current status.", messages.WARNING,
            )

    @admin.action(description="Approve selected sellers")
    def approve_sellers(self, request, queryset):
        self._bulk_review(request, queryset, "approve", "approved", messages.SUCCESS)

    @admin.action(description="Suspend selected sellers")
    def suspend_sellers(self, request, queryset):
        self._bulk_review(request, queryset, "suspend", "suspended", messages.WARNING)

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if change and "status" in form.changed_data:      # edited by hand on the detail page
            queue_status_email(obj.pk)
