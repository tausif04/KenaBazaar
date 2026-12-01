from unittest.mock import patch

from django.core import mail
from rest_framework.test import APITestCase

from .models import SellerProfile
from .tasks import send_seller_status_email
from .testing import User, auth, make_seller, make_user

P = SellerProfile.Status
BASE = "/api/admin/sellers/"


def make_staff(email="staff@kb.com"):
    return User.objects.create_user(email=email, password="pass1234!", is_staff=True)


class StaffBoundaryTests(APITestCase):
    """Only is_staff users get in; everyone else is refused on every endpoint."""

    def setUp(self):
        _, self.profile = make_seller("s@kb.com", "Shop", P.PENDING)

    def endpoints(self):
        return [
            ("get", BASE), ("get", f"{BASE}summary/"), ("get", f"{BASE}{self.profile.pk}/"),
            ("post", f"{BASE}{self.profile.pk}/approve/"),
            ("post", f"{BASE}{self.profile.pk}/reject/"),
            ("post", f"{BASE}{self.profile.pk}/suspend/"),
        ]

    def test_anonymous_gets_401(self):
        for method, url in self.endpoints():
            self.assertEqual(getattr(self.client, method)(url).status_code, 401, url)

    def test_customer_gets_403(self):
        auth(self.client, make_user("c@kb.com"))
        for method, url in self.endpoints():
            self.assertEqual(getattr(self.client, method)(url).status_code, 403, url)

    def test_an_approved_seller_is_not_staff(self):
        user, _ = make_seller("a@kb.com", "Approved")
        auth(self.client, user)
        self.assertEqual(self.client.post(f"{BASE}{self.profile.pk}/approve/").status_code, 403)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.status, P.PENDING)

    def test_staff_is_allowed(self):
        auth(self.client, make_staff())
        self.assertEqual(self.client.get(BASE).status_code, 200)


class ListAndSummaryTests(APITestCase):
    def setUp(self):
        self.pending = make_seller("p@kb.com", "Pending Shop", P.PENDING)[1]
        self.approved = make_seller("a@kb.com", "Approved Shop", P.APPROVED)[1]
        self.suspended = make_seller("s@kb.com", "Suspended Shop", P.SUSPENDED)[1]
        auth(self.client, make_staff())

    def test_filter_by_status(self):
        data = self.client.get(BASE, {"status": "pending"}).data
        self.assertEqual([r["shop_name"] for r in data["results"]], ["Pending Shop"])

    def test_unknown_status_is_a_400_not_an_empty_page(self):
        self.assertEqual(self.client.get(BASE, {"status": "nope"}).status_code, 400)

    def test_search_by_shop_and_owner_email(self):
        self.assertEqual(self.client.get(BASE, {"search": "Approved"}).data["count"], 1)
        self.assertEqual(self.client.get(BASE, {"search": "s@kb.com"}).data["count"], 1)

    def test_row_shape_includes_owner_and_no_password_fields(self):
        row = self.client.get(BASE, {"status": "pending"}).data["results"][0]
        self.assertEqual(row["owner"]["email"], "p@kb.com")
        self.assertNotIn("password", str(row))

    def test_summary_counts_every_status_including_zero(self):
        self.assertEqual(
            self.client.get(f"{BASE}summary/").data,
            {"pending": 1, "approved": 1, "suspended": 1, "rejected": 0, "total": 3},
        )

    def test_query_count_does_not_grow_with_rows(self):
        with self.assertNumQueries(3):   # auth user, COUNT, one joined page query
            self.client.get(BASE)
        for i in range(10):
            make_seller(f"x{i}@kb.com", f"Extra {i}", P.PENDING)
        with self.assertNumQueries(3):
            self.client.get(BASE)


class DecisionTests(APITestCase):
    def setUp(self):
        self.staff = make_staff()
        self.owner, self.profile = make_seller("o@kb.com", "Z Store", P.PENDING)
        auth(self.client, self.staff)

    def act(self, name, body=None, pk=None):
        return self.client.post(f"{BASE}{pk or self.profile.pk}/{name}/", body or {}, format="json")

    def test_approve_sets_status_and_audit_trail(self):
        r = self.act("approve")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.data["status"], "approved")
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.reviewed_by, self.staff)
        self.assertIsNotNone(self.profile.reviewed_at)
        self.assertEqual(r.data["reviewed_by"], "staff@kb.com")

    def test_approved_seller_can_now_use_the_seller_api(self):
        auth(self.client, self.owner)
        self.assertEqual(self.client.get("/api/seller/dashboard/").status_code, 403)
        auth(self.client, self.staff)
        self.act("approve")
        auth(self.client, self.owner)
        self.assertEqual(self.client.get("/api/seller/dashboard/").status_code, 200)

    def test_owner_sees_new_status_and_reason_in_auth_me(self):
        self.act("reject", {"note": "Please add a valid phone number."})
        auth(self.client, self.owner)
        me = self.client.get("/api/auth/me/").data
        self.assertEqual(me["seller"]["status"], "rejected")
        self.assertEqual(me["seller"]["review_note"], "Please add a valid phone number.")
        self.assertFalse(me["is_staff"])

    def test_staff_flag_in_auth_me(self):
        self.assertTrue(self.client.get("/api/auth/me/").data["is_staff"])

    def test_reject_requires_a_reason(self):
        for body in ({}, {"note": ""}, {"note": "   "}):
            self.assertEqual(self.act("reject", body).status_code, 400, body)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.status, P.PENDING)

    def test_reject_only_from_pending(self):
        self.act("approve")
        self.assertEqual(self.act("reject", {"note": "x"}).status_code, 409)

    def test_suspend_only_from_approved(self):
        self.assertEqual(self.act("suspend").status_code, 409)       # still pending
        self.act("approve")
        r = self.act("suspend", {"note": "Counterfeit complaints"})
        self.assertEqual((r.status_code, r.data["status"]), (200, "suspended"))

    def test_reinstate_suspended_and_clear_old_note(self):
        self.act("approve")
        self.act("suspend", {"note": "Under investigation"})
        r = self.act("approve")
        self.assertEqual(r.data["status"], "approved")
        self.assertEqual(r.data["review_note"], "")

    def test_a_rejected_applicant_can_still_be_approved_later(self):
        self.act("reject", {"note": "Missing info"})
        self.assertEqual(self.act("approve").status_code, 200)

    def test_repeating_a_decision_is_a_409_and_sends_no_second_email(self):
        with patch("sellers.services.send_seller_status_email") as task:
            with self.captureOnCommitCallbacks(execute=True):
                self.assertEqual(self.act("approve").status_code, 200)
                self.assertEqual(self.act("approve").status_code, 409)
        task.delay.assert_called_once_with(self.profile.pk)

    def test_unknown_seller_is_404(self):
        self.assertEqual(self.act("approve", pk=99999).status_code, 404)

    def test_decision_endpoints_reject_get_and_put(self):
        self.assertEqual(self.client.get(f"{BASE}{self.profile.pk}/approve/").status_code, 405)
        self.assertEqual(self.client.patch(f"{BASE}{self.profile.pk}/", {"status": "approved"}).status_code, 405)
        self.profile.refresh_from_db()
        self.assertEqual(self.profile.status, P.PENDING)

    def test_email_is_sent_with_the_reason(self):
        self.act("reject", {"note": "Phone number is invalid"})
        self.assertEqual(send_seller_status_email(self.profile.pk), "sent")
        self.assertIn("Phone number is invalid", mail.outbox[0].body)
        self.assertEqual(mail.outbox[0].to, ["o@kb.com"])
