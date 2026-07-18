"""Vidyalink admin API tests (iteration 3)."""
import os
import uuid
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")
BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@vidyalink.app"
ADMIN_PASSWORD = "Admin@12345"


@pytest.fixture(scope="module")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="module")
def admin_headers(client):
    r = client.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200, r.text
    tok = r.json()["access_token"]
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


@pytest.fixture(scope="module")
def student_headers(client):
    email = f"test_admin_check_{uuid.uuid4().hex[:8]}@vidyalink.app"
    r = client.post(f"{API}/auth/register", json={"email": email, "password": "Test@12345", "name": "TEST Adm Check", "city": "Bengaluru"}, timeout=15)
    assert r.status_code == 200, r.text
    tok = r.json()["access_token"]
    return {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}


# ---------- Auth guard ----------
ADMIN_GET_ENDPOINTS = [
    "/admin/stats",
    "/admin/users",
    "/admin/tutors",
    "/admin/bookings",
    "/admin/settings",
]


@pytest.mark.parametrize("path", ADMIN_GET_ENDPOINTS)
def test_admin_endpoints_require_token(client, path):
    r = client.get(f"{API}{path}", timeout=15)
    assert r.status_code == 401, f"{path} expected 401, got {r.status_code}"


@pytest.mark.parametrize("path", ADMIN_GET_ENDPOINTS)
def test_admin_endpoints_forbid_student(client, student_headers, path):
    r = client.get(f"{API}{path}", headers=student_headers, timeout=15)
    assert r.status_code == 403, f"{path} expected 403, got {r.status_code}"


# ---------- Stats ----------
def test_admin_stats_shape(client, admin_headers):
    r = client.get(f"{API}/admin/stats", headers=admin_headers, timeout=15)
    assert r.status_code == 200, r.text
    d = r.json()
    required = {
        "users_count", "tutors_count", "pending_verifications", "bookings_count",
        "revenue_total", "platform_earnings", "commission_percent",
        "top_categories", "bookings_last_7_days",
    }
    assert required <= set(d.keys()), f"missing keys: {required - set(d.keys())}"
    assert isinstance(d["top_categories"], list)
    assert isinstance(d["bookings_last_7_days"], list)
    assert len(d["bookings_last_7_days"]) == 7
    assert d["tutors_count"] >= 12


# ---------- Users ----------
def test_admin_users_excludes_admin_and_password(client, admin_headers):
    r = client.get(f"{API}/admin/users", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    users = r.json()
    assert isinstance(users, list)
    assert all(u.get("role") != "admin" for u in users)
    assert all("hashed_password" not in u for u in users)
    assert all("_id" not in u for u in users)


# ---------- Tutors admin ----------
def test_admin_tutors_pending_filter(client, admin_headers):
    r_pending = client.get(f"{API}/admin/tutors", params={"pending": "true"}, headers=admin_headers, timeout=15)
    r_verified = client.get(f"{API}/admin/tutors", params={"pending": "false"}, headers=admin_headers, timeout=15)
    assert r_pending.status_code == 200 and r_verified.status_code == 200
    assert all(t.get("verified") is False for t in r_pending.json())
    assert all(t.get("verified") is True for t in r_verified.json())


@pytest.fixture(scope="module")
def sacrificial_tutor(client):
    """Create a real tutor via /tutor/apply we can approve + delete."""
    email = f"test_tutor_admin_{uuid.uuid4().hex[:8]}@vidyalink.app"
    r = client.post(f"{API}/auth/register", json={"email": email, "password": "Test@12345", "name": "TEST TutorAdm", "city": "Bengaluru"}, timeout=15)
    assert r.status_code == 200, r.text
    tok = r.json()["access_token"]
    hdr = {"Authorization": f"Bearer {tok}", "Content-Type": "application/json"}
    apply = {
        "bio": "TEST tutor for admin ops",
        "qualifications": ["B.Sc"],
        "experience_years": 1,
        "subjects": ["Math"],
        "categories": ["school"],
        "languages": ["English"],
        "city": "Bengaluru",
        "locality": "Koramangala",
        "fee_per_hour": 300,
        "modes": ["online"],
    }
    r = client.post(f"{API}/tutor/apply", json=apply, headers=hdr, timeout=15)
    assert r.status_code == 200, r.text
    return {"tutor_id": r.json()["id"], "user_email": email, "user_token": tok}


def test_admin_patch_tutor_verify_and_feature(client, admin_headers, sacrificial_tutor):
    tid = sacrificial_tutor["tutor_id"]
    r = client.patch(f"{API}/admin/tutors/{tid}", json={"verified": True, "featured": True}, headers=admin_headers, timeout=15)
    assert r.status_code == 200, r.text
    upd = r.json()
    assert upd["verified"] is True and upd["featured"] is True
    # confirm persistence
    r2 = client.get(f"{API}/tutors/{tid}", timeout=15)
    assert r2.status_code == 200
    assert r2.json()["verified"] is True


def test_admin_patch_tutor_404(client, admin_headers):
    r = client.patch(f"{API}/admin/tutors/nope-id", json={"verified": True}, headers=admin_headers, timeout=15)
    assert r.status_code == 404


def test_admin_delete_tutor_and_demote_owner(client, admin_headers, sacrificial_tutor):
    tid = sacrificial_tutor["tutor_id"]
    r = client.delete(f"{API}/admin/tutors/{tid}", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    # Tutor gone
    r2 = client.get(f"{API}/tutors/{tid}", timeout=15)
    assert r2.status_code == 404
    # Owner demoted -> role student
    tok = sacrificial_tutor["user_token"]
    hdr = {"Authorization": f"Bearer {tok}"}
    r3 = client.get(f"{API}/auth/me", headers=hdr, timeout=15)
    assert r3.status_code == 200
    assert r3.json()["role"] == "student"


# ---------- Bookings ----------
def test_admin_bookings_status_filter(client, admin_headers):
    r_all = client.get(f"{API}/admin/bookings", headers=admin_headers, timeout=15)
    assert r_all.status_code == 200
    r_conf = client.get(f"{API}/admin/bookings", params={"status_filter": "confirmed"}, headers=admin_headers, timeout=15)
    assert r_conf.status_code == 200
    assert all(b["status"] == "confirmed" for b in r_conf.json())
    r_can = client.get(f"{API}/admin/bookings", params={"status_filter": "cancelled"}, headers=admin_headers, timeout=15)
    assert all(b["status"] == "cancelled" for b in r_can.json())


# ---------- Settings ----------
def test_admin_settings_get_and_patch_persists(client, admin_headers):
    r = client.get(f"{API}/admin/settings", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    d = r.json()
    assert "commission_percent" in d and "minimum_fee" in d

    new_c = 17.5
    new_m = 250
    r2 = client.patch(f"{API}/admin/settings", json={"commission_percent": new_c, "minimum_fee": new_m}, headers=admin_headers, timeout=15)
    assert r2.status_code == 200
    assert r2.json()["commission_percent"] == new_c
    assert r2.json()["minimum_fee"] == new_m

    # persistence
    r3 = client.get(f"{API}/admin/settings", headers=admin_headers, timeout=15)
    assert r3.json()["commission_percent"] == new_c
    assert r3.json()["minimum_fee"] == new_m


# ---------- Categories CMS ----------
def test_admin_categories_add_and_delete(client, admin_headers):
    name = f"TEST Cat {uuid.uuid4().hex[:6]}"
    r = client.post(f"{API}/admin/categories", json={"name": name}, headers=admin_headers, timeout=15)
    assert r.status_code == 200, r.text
    cid = r.json()["id"]

    # Duplicate 400
    r_dup = client.post(f"{API}/admin/categories", json={"name": name}, headers=admin_headers, timeout=15)
    assert r_dup.status_code == 400

    # public /categories reflects
    r_list = client.get(f"{API}/categories", timeout=15)
    ids = [c["id"] for c in r_list.json()]
    assert cid in ids

    # delete
    r_del = client.delete(f"{API}/admin/categories/{cid}", headers=admin_headers, timeout=15)
    assert r_del.status_code == 200
    # delete again -> 404
    r_del2 = client.delete(f"{API}/admin/categories/{cid}", headers=admin_headers, timeout=15)
    assert r_del2.status_code == 404


# ---------- Cities CMS ----------
def test_admin_cities_add_and_delete(client, admin_headers):
    name = f"TESTCity{uuid.uuid4().hex[:6]}"
    r_add = client.post(f"{API}/admin/cities", json={"name": name}, headers=admin_headers, timeout=15)
    assert r_add.status_code == 200
    assert name in r_add.json()

    # duplicate 400
    r_dup = client.post(f"{API}/admin/cities", json={"name": name}, headers=admin_headers, timeout=15)
    assert r_dup.status_code == 400

    # /cities reflects
    r_cities = client.get(f"{API}/cities", timeout=15)
    assert name in r_cities.json()

    # delete
    r_del = client.delete(f"{API}/admin/cities/{name}", headers=admin_headers, timeout=15)
    assert r_del.status_code == 200
    assert name not in r_del.json()
    # delete again -> 404
    r_del2 = client.delete(f"{API}/admin/cities/{name}", headers=admin_headers, timeout=15)
    assert r_del2.status_code == 404
