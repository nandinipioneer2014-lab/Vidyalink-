"""Vidyalink backend API test suite"""
import os
import uuid
import pytest
import requests
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[2] / "frontend" / ".env")
BASE_URL = os.environ["EXPO_PUBLIC_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"


@pytest.fixture(scope="session")
def client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def student_creds():
    email = f"test_{uuid.uuid4().hex[:8]}@vidyalink.app"
    return {"email": email, "password": "Test@12345", "name": "TEST Student", "city": "Bengaluru"}


@pytest.fixture(scope="session")
def student_token(client, student_creds):
    r = client.post(f"{API}/auth/register", json=student_creds, timeout=30)
    assert r.status_code == 200, r.text
    data = r.json()
    assert "access_token" in data and "user" in data
    assert data["user"]["email"] == student_creds["email"].lower()
    return data["access_token"]


@pytest.fixture(scope="session")
def auth_headers(student_token):
    return {"Authorization": f"Bearer {student_token}", "Content-Type": "application/json"}


# ---------- Health ----------
def test_health(client):
    r = client.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# ---------- Auth ----------
def test_login_invalid(client):
    r = client.post(f"{API}/auth/login", json={"email": "nope@x.com", "password": "wrong"}, timeout=15)
    assert r.status_code == 401


def test_login_admin(client):
    r = client.post(f"{API}/auth/login", json={"email": "admin@vidyalink.app", "password": "Admin@12345"}, timeout=15)
    assert r.status_code == 200, r.text
    assert "access_token" in r.json()


def test_me_requires_auth(client):
    r = client.get(f"{API}/auth/me", timeout=15)
    assert r.status_code == 401


def test_me_with_token(client, auth_headers, student_creds):
    r = client.get(f"{API}/auth/me", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert body["email"] == student_creds["email"].lower()
    assert "hashed_password" not in body


def test_register_duplicate(client, student_creds):
    r = client.post(f"{API}/auth/register", json=student_creds, timeout=15)
    assert r.status_code == 400


# ---------- Categories & Cities ----------
def test_categories(client):
    r = client.get(f"{API}/categories", timeout=15)
    assert r.status_code == 200
    cats = r.json()
    assert isinstance(cats, list) and len(cats) == 18
    assert {"id", "name", "icon", "color"} <= set(cats[0].keys())


def test_cities(client):
    r = client.get(f"{API}/cities", timeout=15)
    assert r.status_code == 200
    cities = r.json()
    assert "Bengaluru" in cities and len(cities) >= 10


# ---------- Tutors ----------
def test_tutors_list(client):
    r = client.get(f"{API}/tutors", timeout=15)
    assert r.status_code == 200
    tutors = r.json()
    assert len(tutors) == 12
    assert all("_id" not in t for t in tutors)


def test_tutors_filters(client):
    r = client.get(f"{API}/tutors", params={"category": "jee"}, timeout=15)
    assert r.status_code == 200
    assert all("jee" in t["categories"] for t in r.json())

    r = client.get(f"{API}/tutors", params={"city": "Bengaluru"}, timeout=15)
    assert all(t["city"] == "Bengaluru" for t in r.json())

    r = client.get(f"{API}/tutors", params={"min_rating": 4.8}, timeout=15)
    assert all(t["rating"] >= 4.8 for t in r.json())

    r = client.get(f"{API}/tutors", params={"max_fee": 600}, timeout=15)
    assert all(t["fee_per_hour"] <= 600 for t in r.json())

    r = client.get(f"{API}/tutors", params={"mode": "online"}, timeout=15)
    assert all("online" in t["modes"] for t in r.json())

    r = client.get(f"{API}/tutors", params={"featured": "true"}, timeout=15)
    assert all(t.get("featured") is True for t in r.json())

    r = client.get(f"{API}/tutors", params={"q": "IELTS"}, timeout=15)
    assert len(r.json()) >= 1


def test_tutor_detail(client):
    r = client.get(f"{API}/tutors/t-anaya-sharma", timeout=15)
    assert r.status_code == 200
    body = r.json()
    assert body["id"] == "t-anaya-sharma"
    assert isinstance(body.get("reviews"), list)


def test_tutor_detail_404(client):
    r = client.get(f"{API}/tutors/does-not-exist", timeout=15)
    assert r.status_code == 404


# ---------- Bookings ----------
@pytest.fixture(scope="session")
def created_booking(client, auth_headers):
    payload = {"tutor_id": "t-anaya-sharma", "mode": "online", "date": "2026-02-01", "slot": "10:00 AM", "note": "TEST"}
    r = client.post(f"{API}/bookings", json=payload, headers=auth_headers, timeout=15)
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["status"] == "confirmed" and b["type"] == "demo" and b["fee"] == 0
    return b


def test_create_booking_requires_auth(client):
    r = client.post(f"{API}/bookings", json={"tutor_id": "t-anaya-sharma", "mode": "online", "date": "2026-02-01", "slot": "10:00 AM"}, timeout=15)
    assert r.status_code == 401


def test_create_booking_bad_tutor(client, auth_headers):
    r = client.post(f"{API}/bookings", json={"tutor_id": "nope", "mode": "online", "date": "2026-02-01", "slot": "10:00 AM"}, headers=auth_headers, timeout=15)
    assert r.status_code == 404


def test_list_bookings(client, auth_headers, created_booking):
    r = client.get(f"{API}/bookings", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    ids = [b["id"] for b in r.json()]
    assert created_booking["id"] in ids


def test_cancel_booking(client, auth_headers, created_booking):
    r = client.delete(f"{API}/bookings/{created_booking['id']}", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    # Verify status
    r = client.get(f"{API}/bookings", headers=auth_headers, timeout=15)
    booking = next((b for b in r.json() if b["id"] == created_booking["id"]), None)
    assert booking and booking["status"] == "cancelled"


def test_cancel_booking_404(client, auth_headers):
    r = client.delete(f"{API}/bookings/nonexistent", headers=auth_headers, timeout=15)
    assert r.status_code == 404


# ---------- Wishlist ----------
def test_wishlist_toggle_flow(client, auth_headers):
    tid = "t-rohan-kapoor"
    r = client.post(f"{API}/wishlist/toggle", json={"tutor_id": tid}, headers=auth_headers, timeout=15)
    assert r.status_code == 200 and r.json()["action"] == "added"

    r = client.get(f"{API}/wishlist", headers=auth_headers, timeout=15)
    assert r.status_code == 200
    ids = [t["id"] for t in r.json()]
    assert tid in ids

    r = client.post(f"{API}/wishlist/toggle", json={"tutor_id": tid}, headers=auth_headers, timeout=15)
    assert r.json()["action"] == "removed"

    r = client.get(f"{API}/wishlist", headers=auth_headers, timeout=15)
    assert tid not in [t["id"] for t in r.json()]


def test_wishlist_requires_auth(client):
    r = client.get(f"{API}/wishlist", timeout=15)
    assert r.status_code == 401
