import logging

from django.db import transaction
from django.utils import timezone

from .tasks import send_seller_status_email

logger = logging.getLogger(__name__)


def queue_status_email(profile_id):
    """Queue the email only AFTER the status change is committed.

    Otherwise the worker could run before the commit, read the old status and
    send the wrong message. A broker outage must never break the admin's save,
    so failures are logged instead of raised.
    """
    def _enqueue():
        try:
            send_seller_status_email.delay(profile_id)
        except Exception:
            logger.exception("Could not queue status email for seller %s", profile_id)

    transaction.on_commit(_enqueue)


# ---------- staff review of seller applications ----------

class InvalidTransition(Exception):
    """The requested status change is not allowed from the seller's current status."""


def _transitions():
    from .models import SellerProfile
    st = SellerProfile.Status
    # action -> (target status, statuses it may start from)
    return {
        "approve": (st.APPROVED, {st.PENDING, st.SUSPENDED, st.REJECTED}),
        "reject": (st.REJECTED, {st.PENDING}),
        "suspend": (st.SUSPENDED, {st.APPROVED}),
    }


def review_seller(profile_id, action, reviewer, note=""):
    """Apply one staff decision to a seller, safely.

    - select_for_update() locks the row, so two staff members clicking at the same
      moment cannot both act on the same stale status (the second one sees the new
      status and gets InvalidTransition instead of silently overwriting).
    - Allowed moves are an explicit table, so e.g. "approve" on an already
      approved seller is a clear conflict, not a no-op that re-sends the email.
    - The email is queued only after the commit (see queue_status_email).
    """
    from .models import SellerProfile

    target, allowed_from = _transitions()[action]
    with transaction.atomic():
        profile = SellerProfile.objects.select_for_update().select_related("user").get(pk=profile_id)
        if profile.status not in allowed_from:
            raise InvalidTransition(
                f"Cannot {action} a seller whose status is “{profile.get_status_display()}”."
            )
        profile.status = target
        # A note explains a negative decision; approving clears any old one.
        profile.review_note = "" if target == SellerProfile.Status.APPROVED else note.strip()
        profile.reviewed_by = reviewer
        profile.reviewed_at = timezone.now()
        profile.save(update_fields=["status", "review_note", "reviewed_by", "reviewed_at"])
        queue_status_email(profile.pk)
    return profile
