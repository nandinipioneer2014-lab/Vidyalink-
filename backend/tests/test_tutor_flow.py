"""Vidyalink tutor onboarding + dashboard flow tests (iteration 2)"""
import os
import uuid
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")
BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"


def _reg(email_prefix="tutor"):
    email = f"TEST_{email_prefix}_{uuid.uuid4().hex[:8]}@gmail.com"
    creds = {"email": email, "password": "Test@12345", "name": f"TEST {email_prefix.title()}", "city": "Bengaluru"}
    r = requests.post(f"{API}/auth/register", json=creds, timeout=30)
    assert r.status_code == 200, r.text
    d = r.json()
    return creds, d["access_token"], d["user"]


@pytest.fixture(scope="module")
def tutor_ctx():
    creds, token, user = _reg("tutor")
    return {"creds": creds, "token": token, "user": user, "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}}


@pytest.fixture(scope="module")
def student_ctx():
    creds, token, user = _reg("stud")
    return {"creds": creds, "token": token, "user": user, "headers": {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}}


APPLY_BODY = {
    "bio": "Experienced tutor with more than 5 years teaching Physics and Maths for JEE aspirants.",
    "qualifications": ["B.Tech IIT Delhi"],
    "experience_years": 5,
    "subjects": ["Physics", "Mathematics"],
    "categories": ["jee", "school"],
    "languages": ["English", "Hindi"],
    "city": "Bengaluru",
    "locality": "Koramangala",
    "fee_per_hour": 700,
    "modes": ["online", "offline"],
}


# ----- Apply -----
def test_apply_requires_auth():
    r = requests.post(f"{API}/tutor/apply", json=APPLY_BODY, timeout=15)
    assert r.status_code == 401


def test_apply_creates_listing_and_promotes_role(tutor_ctx):
    r = requests.post(f"{API}/tutor/apply", json=APPLY_BODY, headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["id"].startswith("t-") and body["verified"] is False
    assert body["owner_user_id"] == tutor_ctx["user"]["id"]
    assert body["fee_per_hour"] == 700
    assert "_id" not in body
    tutor_ctx["tutor_id"] = body["id"]

    # role promoted
    me = requests.get(f"{API}/auth/me", headers=tutor_ctx["headers"], timeout=15).json()
    assert me["role"] == "tutor"
    assert me.get("tutor_id") == body["id"]


def test_apply_duplicate_400(tutor_ctx):
    r = requests.post(f"{API}/tutor/apply", json=APPLY_BODY, headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 400
    assert "already" in r.json()["detail"].lower()


# ----- GET/PATCH me -----
def test_tutor_me(tutor_ctx):
    r = requests.get(f"{API}/tutor/me", headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200
    assert r.json()["owner_user_id"] == tutor_ctx["user"]["id"]


def test_tutor_me_404_for_student(student_ctx):
    r = requests.get(f"{API}/tutor/me", headers=student_ctx["headers"], timeout=15)
    assert r.status_code == 404


def test_tutor_patch_updates(tutor_ctx):
    payload = {"bio": "Updated bio TEST", "fee_per_hour": 999, "locality": "Indiranagar"}
    r = requests.patch(f"{API}/tutor/me", json=payload, headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["bio"] == "Updated bio TEST"
    assert body["fee_per_hour"] == 999
    assert body["locality"] == "Indiranagar"

    # verify via GET
    r2 = requests.get(f"{API}/tutor/me", headers=tutor_ctx["headers"], timeout=15).json()
    assert r2["fee_per_hour"] == 999


# ----- Booking on this tutor stores tutor_user_id + fee_per_hour -----
@pytest.fixture(scope="module")
def student_booking(student_ctx, tutor_ctx):
    payload = {"tutor_id": tutor_ctx["tutor_id"], "mode": "online", "date": "2026-03-01", "slot": "11:00 AM", "note": "TEST book"}
    r = requests.post(f"{API}/bookings", json=payload, headers=student_ctx["headers"], timeout=15)
    assert r.status_code == 200, r.text
    return r.json()


def test_booking_has_tutor_user_id(student_booking, tutor_ctx):
    assert student_booking["tutor_user_id"] == tutor_ctx["user"]["id"]
    assert student_booking["fee_per_hour"] == 999  # picked from updated tutor
    assert student_booking["status"] == "confirmed"


# ----- Tutor bookings list -----
def test_tutor_bookings_scoped(tutor_ctx, student_booking):
    r = requests.get(f"{API}/tutor/bookings", headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200
    ids = [b["id"] for b in r.json()]
    assert student_booking["id"] in ids


# ----- Booking status update -----
def test_status_update_forbidden_for_unrelated(tutor_ctx, student_booking):
    _, tk, _ = _reg("outsider")
    hdr = {"Authorization": f"Bearer {tk}", "Content-Type": "application/json"}
    r = requests.patch(f"{API}/bookings/{student_booking['id']}/status", json={"status": "cancelled"}, headers=hdr, timeout=15)
    assert r.status_code == 403


def test_status_update_by_tutor(tutor_ctx, student_booking):
    r = requests.patch(f"{API}/bookings/{student_booking['id']}/status", json={"status": "completed"}, headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == "completed"


def test_status_update_invalid_status(tutor_ctx, student_booking):
    r = requests.patch(f"{API}/bookings/{student_booking['id']}/status", json={"status": "weird"}, headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 400


# ----- Earnings -----
def test_earnings_shape(tutor_ctx):
    r = requests.get(f"{API}/tutor/earnings", headers=tutor_ctx["headers"], timeout=15)
    assert r.status_code == 200
    body = r.json()
    for k in ("total_bookings", "completed_bookings", "upcoming_bookings", "earnings_total", "rating", "reviews_count"):
        assert k in body
    assert body["total_bookings"] >= 1
    assert body["completed_bookings"] >= 1


# ----- Regression: role for fresh user is student -----
def test_new_user_defaults_to_student():
    _, _, user = _reg("regr")
    assert user["role"] == "student"


# ----- Regression: seeded tutor booking works but tutor_user_id is null -----
def test_seeded_tutor_booking_null_tutor_user_id(student_ctx):
    payload = {"tutor_id": "t-anaya-sharma", "mode": "online", "date": "2026-04-01", "slot": "10:00 AM"}
    r = requests.post(f"{API}/bookings", json=payload, headers=student_ctx["headers"], timeout=15)
    assert r.status_code == 200
    assert r.json().get("tutor_user_id") is None
