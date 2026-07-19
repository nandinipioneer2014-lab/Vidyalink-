from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import asyncio
import logging
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional
from datetime import datetime, timezone, timedelta
import bcrypt
from jose import jwt, JWTError


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url, serverSelectionTimeoutMS=10000)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'vidyalink-dev-secret-change-in-prod-8f3d2b')
JWT_ALG = 'HS256'
JWT_TTL_SECONDS = 60 * 60 * 24 * 30  # 30 days
ADMIN_EMAIL = os.environ.get('ADMIN_EMAIL', 'admin@vidyalink.app')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'Admin@12345')

logger = logging.getLogger("vidyalink")
logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(name)s: %(message)s')


@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Run seeding as a background task so startup completes fast for k8s
    # health checks (Atlas latency shouldn't block the server from responding).
    task = asyncio.create_task(_seed_safe())
    try:
        yield
    finally:
        task.cancel()
        try:
            client.close()
        except Exception:
            pass


async def _seed_safe():
    try:
        await seed_db_impl()
    except Exception as e:
        logger.exception(f"Seeding failed (non-fatal): {e}")


app = FastAPI(title="Vidyalink API", lifespan=lifespan)
api = APIRouter(prefix="/api")


# ---------- Helpers ----------
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_password(p: str, h: str) -> bool:
    try:
        return bcrypt.checkpw(p.encode(), h.encode())
    except Exception:
        return False


def make_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "iat": int(time.time()),
        "exp": int(time.time()) + JWT_TTL_SECONDS,
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


def decode_token(token: str) -> Optional[dict]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except JWTError:
        return None


async def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing authorization header")
    token = authorization.split(" ", 1)[1]
    payload = decode_token(token)
    if not payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "hashed_password": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


# ---------- Models ----------
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    city: Optional[str] = "Bengaluru"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class AuthResponse(BaseModel):
    access_token: str
    user: dict


class BookingCreate(BaseModel):
    tutor_id: str
    mode: str  # online | offline
    date: str  # ISO string
    slot: str  # e.g. "10:00 AM"
    note: Optional[str] = ""


class TutorApply(BaseModel):
    bio: str
    qualifications: List[str] = Field(default_factory=list)
    experience_years: int = 0
    subjects: List[str] = Field(default_factory=list)
    categories: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    city: str
    locality: str = ""
    fee_per_hour: int
    modes: List[str] = Field(default_factory=lambda: ["online"])
    gender: Optional[str] = None
    avatar_url: Optional[str] = None
    cover_url: Optional[str] = None


class TutorUpdate(BaseModel):
    bio: Optional[str] = None
    qualifications: Optional[List[str]] = None
    experience_years: Optional[int] = None
    subjects: Optional[List[str]] = None
    categories: Optional[List[str]] = None
    languages: Optional[List[str]] = None
    city: Optional[str] = None
    locality: Optional[str] = None
    fee_per_hour: Optional[int] = None
    modes: Optional[List[str]] = None
    avatar_url: Optional[str] = None
    cover_url: Optional[str] = None


class BookingStatusUpdate(BaseModel):
    status: str  # completed | cancelled | confirmed


class WishlistToggle(BaseModel):
    tutor_id: str


class ReviewCreate(BaseModel):
    tutor_id: str
    rating: int
    comment: str


# ---------- Auth Routes ----------
@api.post("/auth/register", response_model=AuthResponse)
async def register(body: UserRegister):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    doc = {
        "id": user_id,
        "email": body.email.lower(),
        "name": body.name,
        "city": body.city or "Bengaluru",
        "role": "student",
        "hashed_password": hash_password(body.password),
        "wishlist": [],
        "avatar_url": None,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one(doc)
    token = make_token(user_id, doc["email"], doc["role"])
    safe_user = {k: v for k, v in doc.items() if k not in ("_id", "hashed_password")}
    return AuthResponse(access_token=token, user=safe_user)


@api.post("/auth/login", response_model=AuthResponse)
async def login(body: UserLogin):
    user = await db.users.find_one({"email": body.email.lower()})
    if not user or not verify_password(body.password, user["hashed_password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = make_token(user["id"], user["email"], user.get("role", "student"))
    safe_user = {k: v for k, v in user.items() if k not in ("_id", "hashed_password")}
    return AuthResponse(access_token=token, user=safe_user)


@api.get("/auth/me")
async def me(current=Depends(get_current_user)):
    return current


# ---------- Categories ----------
@api.get("/categories")
async def categories():
    docs = await db.categories.find({}, {"_id": 0}).sort("name", 1).to_list(200)
    return docs or CATEGORIES_SEED


# ---------- Cities ----------
@api.get("/cities")
async def cities():
    doc = await db.config.find_one({"key": "cities"}, {"_id": 0})
    if doc:
        return doc.get("value", [])
    return ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Kolkata", "Ahmedabad", "Jaipur", "Kochi"]


# ---------- Admin ----------
async def require_admin(current=Depends(get_current_user)) -> dict:
    if current.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return current


class TutorAdminPatch(BaseModel):
    verified: Optional[bool] = None
    featured: Optional[bool] = None


class SettingsPatch(BaseModel):
    commission_percent: Optional[float] = None
    minimum_fee: Optional[int] = None


class CategoryCreate(BaseModel):
    name: str
    icon: str = "school-outline"
    color: str = "#005B9F"


class CityCreate(BaseModel):
    name: str


DEFAULT_SETTINGS = {"commission_percent": 15.0, "minimum_fee": 200}


async def get_settings() -> dict:
    doc = await db.config.find_one({"key": "settings"}, {"_id": 0})
    if doc:
        return {**DEFAULT_SETTINGS, **doc.get("value", {})}
    return DEFAULT_SETTINGS


@api.get("/admin/stats")
async def admin_stats(_admin=Depends(require_admin)):
    users_count = await db.users.count_documents({"role": {"$ne": "admin"}})
    tutors_count = await db.tutors.count_documents({})
    pending_count = await db.tutors.count_documents({"verified": False})
    bookings_count = await db.bookings.count_documents({})
    completed = await db.bookings.find({"status": "completed"}, {"_id": 0, "fee": 1}).to_list(5000)
    revenue = sum(b.get("fee", 0) for b in completed)
    settings = await get_settings()
    platform_earnings = int(revenue * (settings["commission_percent"] / 100.0))

    # Top categories (by tutor count)
    pipeline = [
        {"$unwind": "$categories"},
        {"$group": {"_id": "$categories", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5},
    ]
    top_cats = await db.tutors.aggregate(pipeline).to_list(5)

    # Bookings last 7 days series
    now = datetime.now(timezone.utc)
    from_iso = (now - timedelta(days=7)).isoformat()
    recent = await db.bookings.find(
        {"created_at": {"$gte": from_iso}}, {"_id": 0, "created_at": 1}
    ).to_list(2000)
    series: dict = {}
    for i in range(7):
        d = (now - timedelta(days=6 - i)).date().isoformat()
        series[d] = 0
    for b in recent:
        try:
            d = b["created_at"][:10]
            if d in series:
                series[d] += 1
        except Exception:
            pass

    return {
        "users_count": users_count,
        "tutors_count": tutors_count,
        "pending_verifications": pending_count,
        "bookings_count": bookings_count,
        "revenue_total": revenue,
        "platform_earnings": platform_earnings,
        "commission_percent": settings["commission_percent"],
        "top_categories": [{"category": t["_id"], "count": t["count"]} for t in top_cats],
        "bookings_last_7_days": [{"date": k, "count": v} for k, v in series.items()],
    }


@api.get("/admin/users")
async def admin_users(_admin=Depends(require_admin)):
    docs = await db.users.find(
        {"role": {"$ne": "admin"}}, {"_id": 0, "hashed_password": 0}
    ).sort("created_at", -1).to_list(500)
    return docs


@api.get("/admin/tutors")
async def admin_tutors(pending: Optional[bool] = None, _admin=Depends(require_admin)):
    q: dict = {}
    if pending is True:
        q["verified"] = False
    elif pending is False:
        q["verified"] = True
    docs = await db.tutors.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api.patch("/admin/tutors/{tutor_id}")
async def admin_patch_tutor(tutor_id: str, body: TutorAdminPatch, _admin=Depends(require_admin)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields")
    res = await db.tutors.update_one({"id": tutor_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Tutor not found")
    tutor = await db.tutors.find_one({"id": tutor_id}, {"_id": 0})
    return tutor


@api.delete("/admin/tutors/{tutor_id}")
async def admin_delete_tutor(tutor_id: str, _admin=Depends(require_admin)):
    res = await db.tutors.delete_one({"id": tutor_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Tutor not found")
    # If owned by a user, demote them
    await db.users.update_many({"tutor_id": tutor_id}, {"$set": {"role": "student"}, "$unset": {"tutor_id": ""}})
    return {"ok": True}


@api.get("/admin/bookings")
async def admin_bookings(status_filter: Optional[str] = None, _admin=Depends(require_admin)):
    q: dict = {}
    if status_filter:
        q["status"] = status_filter
    docs = await db.bookings.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api.get("/admin/settings")
async def admin_get_settings(_admin=Depends(require_admin)):
    return await get_settings()


@api.patch("/admin/settings")
async def admin_update_settings(body: SettingsPatch, _admin=Depends(require_admin)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields")
    current = await get_settings()
    current.update(updates)
    await db.config.update_one({"key": "settings"}, {"$set": {"value": current}}, upsert=True)
    return current


@api.post("/admin/categories")
async def admin_add_category(body: CategoryCreate, _admin=Depends(require_admin)):
    cat_id = _slugify_name(body.name)
    existing = await db.categories.find_one({"id": cat_id})
    if existing:
        raise HTTPException(status_code=400, detail="Category with this id already exists")
    doc = {"id": cat_id, "name": body.name, "icon": body.icon, "color": body.color}
    await db.categories.insert_one(doc)
    return {k: v for k, v in doc.items() if k != "_id"}


@api.delete("/admin/categories/{cat_id}")
async def admin_delete_category(cat_id: str, _admin=Depends(require_admin)):
    res = await db.categories.delete_one({"id": cat_id})
    if res.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"ok": True}


@api.post("/admin/cities")
async def admin_add_city(body: CityCreate, _admin=Depends(require_admin)):
    doc = await db.config.find_one({"key": "cities"}, {"_id": 0})
    cities = doc.get("value", []) if doc else []
    if body.name in cities:
        raise HTTPException(status_code=400, detail="City already exists")
    cities.append(body.name)
    await db.config.update_one({"key": "cities"}, {"$set": {"value": cities}}, upsert=True)
    return cities


@api.delete("/admin/cities/{name}")
async def admin_delete_city(name: str, _admin=Depends(require_admin)):
    doc = await db.config.find_one({"key": "cities"}, {"_id": 0})
    cities = doc.get("value", []) if doc else []
    if name not in cities:
        raise HTTPException(status_code=404, detail="City not found")
    cities = [c for c in cities if c != name]
    await db.config.update_one({"key": "cities"}, {"$set": {"value": cities}}, upsert=True)
    return cities


# ---------- Tutors ----------
@api.get("/tutors")
async def list_tutors(
    q: Optional[str] = None,
    category: Optional[str] = None,
    city: Optional[str] = None,
    mode: Optional[str] = None,  # online | offline
    min_rating: Optional[float] = None,
    max_fee: Optional[int] = None,
    featured: Optional[bool] = None,
    limit: int = 50,
):
    query: dict = {}
    if category:
        query["categories"] = category
    if city:
        query["city"] = city
    if mode:
        query["modes"] = mode
    if min_rating is not None:
        query["rating"] = {"$gte": min_rating}
    if max_fee is not None:
        query["fee_per_hour"] = {"$lte": max_fee}
    if featured:
        query["featured"] = True
    if q:
        rx = {"$regex": q, "$options": "i"}
        query["$or"] = [
            {"name": rx}, {"bio": rx}, {"subjects": rx}, {"categories": rx},
        ]
    docs = await db.tutors.find(query, {"_id": 0}).to_list(limit)
    return docs


@api.get("/tutors/{tutor_id}")
async def get_tutor(tutor_id: str):
    tutor = await db.tutors.find_one({"id": tutor_id}, {"_id": 0})
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor not found")
    reviews = await db.reviews.find({"tutor_id": tutor_id}, {"_id": 0}).sort("created_at", -1).to_list(50)
    tutor["reviews"] = reviews
    return tutor


# ---------- Tutor self-service ----------
def _slugify_name(name: str) -> str:
    base = "".join(c.lower() if c.isalnum() else "-" for c in name).strip("-")
    while "--" in base:
        base = base.replace("--", "-")
    return base or "tutor"


@api.post("/tutor/apply")
async def tutor_apply(body: TutorApply, current=Depends(get_current_user)):
    existing = await db.tutors.find_one({"owner_user_id": current["id"]}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="You already have a tutor listing")
    tutor_id = f"t-{_slugify_name(current['name'])}-{uuid.uuid4().hex[:6]}"
    doc = {
        "id": tutor_id,
        "owner_user_id": current["id"],
        "name": current["name"],
        "gender": body.gender,
        "avatar_url": body.avatar_url,
        "cover_url": body.cover_url or "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": body.bio,
        "qualifications": body.qualifications,
        "experience_years": body.experience_years,
        "subjects": body.subjects,
        "categories": body.categories,
        "languages": body.languages or ["English"],
        "city": body.city,
        "locality": body.locality,
        "fee_per_hour": body.fee_per_hour,
        "modes": body.modes or ["online"],
        "rating": 0,
        "reviews_count": 0,
        "featured": False,
        "verified": False,
        "gallery": [],
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.tutors.insert_one(doc)
    await db.users.update_one({"id": current["id"]}, {"$set": {"role": "tutor", "tutor_id": tutor_id}})
    safe = {k: v for k, v in doc.items() if k != "_id"}
    return safe


@api.get("/tutor/me")
async def tutor_me(current=Depends(get_current_user)):
    tutor = await db.tutors.find_one({"owner_user_id": current["id"]}, {"_id": 0})
    if not tutor:
        raise HTTPException(status_code=404, detail="No tutor listing found")
    return tutor


@api.patch("/tutor/me")
async def tutor_update(body: TutorUpdate, current=Depends(get_current_user)):
    updates = {k: v for k, v in body.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")
    res = await db.tutors.update_one({"owner_user_id": current["id"]}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="No tutor listing found")
    tutor = await db.tutors.find_one({"owner_user_id": current["id"]}, {"_id": 0})
    return tutor


@api.get("/tutor/bookings")
async def tutor_bookings(current=Depends(get_current_user)):
    docs = await db.bookings.find({"tutor_user_id": current["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return docs


@api.patch("/bookings/{booking_id}/status")
async def update_booking_status(booking_id: str, body: BookingStatusUpdate, current=Depends(get_current_user)):
    if body.status not in ("confirmed", "completed", "cancelled"):
        raise HTTPException(status_code=400, detail="Invalid status")
    booking = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    is_tutor = booking.get("tutor_user_id") == current["id"]
    is_student = booking.get("user_id") == current["id"]
    if not (is_tutor or is_student):
        raise HTTPException(status_code=403, detail="Not allowed")
    # Only tutors can mark bookings completed; students can only cancel their own.
    if body.status == "completed" and not is_tutor:
        raise HTTPException(status_code=403, detail="Only the tutor can mark a booking completed")
    await db.bookings.update_one({"id": booking_id}, {"$set": {"status": body.status}})
    updated = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    return updated


@api.get("/tutor/earnings")
async def tutor_earnings(current=Depends(get_current_user)):
    bookings = await db.bookings.find({"tutor_user_id": current["id"]}, {"_id": 0}).to_list(1000)
    total = len(bookings)
    completed = [b for b in bookings if b["status"] == "completed"]
    upcoming = [b for b in bookings if b["status"] == "confirmed"]
    # Mock earnings from completed bookings (demo = 0, else fee)
    earnings = sum(b.get("fee", 0) for b in completed)
    tutor = await db.tutors.find_one({"owner_user_id": current["id"]}, {"_id": 0})
    return {
        "total_bookings": total,
        "completed_bookings": len(completed),
        "upcoming_bookings": len(upcoming),
        "earnings_total": earnings,
        "rating": tutor.get("rating", 0) if tutor else 0,
        "reviews_count": tutor.get("reviews_count", 0) if tutor else 0,
    }


# ---------- Bookings ----------
@api.post("/bookings")
async def create_booking(body: BookingCreate, current=Depends(get_current_user)):
    tutor = await db.tutors.find_one({"id": body.tutor_id}, {"_id": 0})
    if not tutor:
        raise HTTPException(status_code=404, detail="Tutor not found")
    booking = {
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "tutor_id": body.tutor_id,
        "tutor_user_id": tutor.get("owner_user_id"),
        "tutor_name": tutor["name"],
        "tutor_avatar": tutor.get("avatar_url"),
        "fee_per_hour": tutor.get("fee_per_hour", 0),
        "mode": body.mode,
        "date": body.date,
        "slot": body.slot,
        "note": body.note or "",
        "status": "confirmed",
        "type": "demo",
        "fee": 0,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.bookings.insert_one(booking)
    return {k: v for k, v in booking.items() if k != "_id"}


@api.get("/bookings")
async def list_bookings(current=Depends(get_current_user)):
    docs = await db.bookings.find({"user_id": current["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    return docs


@api.delete("/bookings/{booking_id}")
async def cancel_booking(booking_id: str, current=Depends(get_current_user)):
    res = await db.bookings.update_one(
        {"id": booking_id, "user_id": current["id"]},
        {"$set": {"status": "cancelled"}},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Booking not found")
    return {"ok": True}


# ---------- Wishlist ----------
@api.post("/wishlist/toggle")
async def wishlist_toggle(body: WishlistToggle, current=Depends(get_current_user)):
    user = await db.users.find_one({"id": current["id"]})
    wl = set(user.get("wishlist", []))
    if body.tutor_id in wl:
        wl.remove(body.tutor_id)
        action = "removed"
    else:
        wl.add(body.tutor_id)
        action = "added"
    await db.users.update_one({"id": current["id"]}, {"$set": {"wishlist": list(wl)}})
    return {"action": action, "wishlist": list(wl)}


@api.get("/wishlist")
async def wishlist(current=Depends(get_current_user)):
    user = await db.users.find_one({"id": current["id"]})
    ids = user.get("wishlist", [])
    if not ids:
        return []
    tutors = await db.tutors.find({"id": {"$in": ids}}, {"_id": 0}).to_list(200)
    return tutors


# ---------- Reviews ----------
@api.post("/reviews")
async def add_review(body: ReviewCreate, current=Depends(get_current_user)):
    review = {
        "id": str(uuid.uuid4()),
        "tutor_id": body.tutor_id,
        "user_id": current["id"],
        "user_name": current["name"],
        "rating": max(1, min(5, body.rating)),
        "comment": body.comment,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.reviews.insert_one(review)
    # recompute rating
    all_reviews = await db.reviews.find({"tutor_id": body.tutor_id}).to_list(1000)
    if all_reviews:
        avg = sum(r["rating"] for r in all_reviews) / len(all_reviews)
        await db.tutors.update_one({"id": body.tutor_id}, {"$set": {"rating": round(avg, 1), "reviews_count": len(all_reviews)}})
    return {k: v for k, v in review.items() if k != "_id"}


# ---------- Health ----------
@api.get("/")
async def root():
    return {"status": "ok", "app": "Vidyalink API"}


app.include_router(api)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Seed Data ----------
CATEGORIES_SEED = [
    {"id": "school", "name": "School Tuition", "icon": "school-outline", "color": "#005B9F"},
    {"id": "college", "name": "College Tuition", "icon": "library-outline", "color": "#0891B2"},
    {"id": "jee", "name": "JEE", "icon": "rocket-outline", "color": "#DC3545"},
    {"id": "neet", "name": "NEET", "icon": "medkit-outline", "color": "#198754"},
    {"id": "upsc", "name": "UPSC", "icon": "shield-checkmark-outline", "color": "#6F42C1"},
    {"id": "ssc", "name": "SSC", "icon": "briefcase-outline", "color": "#FD7E14"},
    {"id": "banking", "name": "Banking", "icon": "cash-outline", "color": "#20C997"},
    {"id": "ielts", "name": "IELTS", "icon": "globe-outline", "color": "#0DCAF0"},
    {"id": "spoken-english", "name": "Spoken English", "icon": "chatbubbles-outline", "color": "#E83E8C"},
    {"id": "coding", "name": "Coding", "icon": "code-slash-outline", "color": "#1E293B"},
    {"id": "music", "name": "Music", "icon": "musical-notes-outline", "color": "#8B5CF6"},
    {"id": "dance", "name": "Dance", "icon": "sparkles-outline", "color": "#EC4899"},
    {"id": "yoga", "name": "Yoga", "icon": "leaf-outline", "color": "#10B981"},
    {"id": "fitness", "name": "Fitness", "icon": "barbell-outline", "color": "#F59E0B"},
    {"id": "art", "name": "Art & Craft", "icon": "color-palette-outline", "color": "#EF4444"},
    {"id": "languages", "name": "Languages", "icon": "language-outline", "color": "#3B82F6"},
    {"id": "personality", "name": "Personality Dev.", "icon": "person-outline", "color": "#7C3AED"},
    {"id": "computer", "name": "Computer Courses", "icon": "laptop-outline", "color": "#0EA5E9"},
]

TUTORS_SEED = [
    {
        "id": "t-anaya-sharma", "name": "Anaya Sharma", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1573496527892-904f897eb744?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA3MDR8MHwxfHNlYXJjaHwyfHxwcm9mZXNzaW9uYWwlMjB0dXRvciUyMHBvcnRyYWl0JTJDJTIwdGVhY2hlciUyQyUyMHNtaWxpbmclMkMlMjBjbGVhbiUyMGJhY2tncm91bmR8ZW58MHx8fHwxNzg0MzQ5MzgwfDA&ixlib=rb-4.1.0&q=85",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1ODR8MHwxfHNlYXJjaHw0fHxhYnN0cmFjdCUyMGJsdWUlMjBncmFkaWVudCUyMGJhY2tncm91bmQlMjBtaW5pbWFsfGVufDB8fHx8MTc4NDM0OTM4MHww&ixlib=rb-4.1.0&q=85",
        "bio": "IIT-D alumna with 8+ years teaching Physics & Math for JEE aspirants. My students have cleared JEE Advanced with top ranks.",
        "qualifications": ["B.Tech, IIT Delhi", "M.Sc Physics"],
        "experience_years": 8, "subjects": ["Physics", "Mathematics", "Chemistry"],
        "categories": ["jee", "school", "neet"],
        "languages": ["English", "Hindi"], "city": "Bengaluru", "locality": "Koramangala",
        "fee_per_hour": 800, "modes": ["online", "offline"], "rating": 4.9, "reviews_count": 128,
        "featured": True, "verified": True,
        "gallery": [
            "https://images.unsplash.com/photo-1509062522246-3755977927d7?w=800",
            "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800",
        ],
    },
    {
        "id": "t-rohan-kapoor", "name": "Rohan Kapoor", "gender": "male",
        "avatar_url": "https://images.unsplash.com/photo-1758876204244-930299843f07?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA3MDR8MHwxfHNlYXJjaHw0fHxwcm9mZXNzaW9uYWwlMjB0dXRvciUyMHBvcnRyYWl0JTJDJTIwdGVhY2hlciUyQyUyMHNtaWxpbmclMkMlMjBjbGVhbiUyMGJhY2tncm91bmR8ZW58MHx8fHwxNzg0MzQ5MzgwfDA&ixlib=rb-4.1.0&q=85",
        "cover_url": "https://images.unsplash.com/photo-1614850523011-8f49ffc73908?w=1200",
        "bio": "Ex-Google engineer teaching coding, DSA & full-stack development. Helped 300+ students crack top tech interviews.",
        "qualifications": ["B.Tech CS, BITS Pilani"], "experience_years": 6,
        "subjects": ["Python", "JavaScript", "DSA", "System Design"],
        "categories": ["coding", "computer"],
        "languages": ["English", "Hindi"], "city": "Bengaluru", "locality": "Indiranagar",
        "fee_per_hour": 1500, "modes": ["online"], "rating": 4.8, "reviews_count": 92,
        "featured": True, "verified": True,
        "gallery": ["https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800"],
    },
    {
        "id": "t-priya-menon", "name": "Priya Menon", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "IELTS trainer with 10+ years — average band 8. Focused on speaking confidence and writing precision.",
        "qualifications": ["MA English Literature", "CELTA Certified"],
        "experience_years": 10, "subjects": ["IELTS", "Spoken English", "Grammar"],
        "categories": ["ielts", "spoken-english", "languages"],
        "languages": ["English", "Malayalam", "Hindi"], "city": "Kochi", "locality": "Kakkanad",
        "fee_per_hour": 700, "modes": ["online", "offline"], "rating": 4.9, "reviews_count": 210,
        "featured": True, "verified": True,
        "gallery": [],
    },
    {
        "id": "t-arjun-verma", "name": "Arjun Verma", "gender": "male",
        "avatar_url": "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=600",
        "cover_url": "https://images.unsplash.com/photo-1614850523011-8f49ffc73908?w=1200",
        "bio": "AIIMS graduate helping NEET aspirants master Biology & Chemistry with concept-first teaching.",
        "qualifications": ["MBBS, AIIMS Delhi"], "experience_years": 5,
        "subjects": ["Biology", "Chemistry", "Physics"], "categories": ["neet", "school"],
        "languages": ["English", "Hindi"], "city": "Delhi", "locality": "South Ex",
        "fee_per_hour": 1200, "modes": ["online", "offline"], "rating": 4.7, "reviews_count": 76,
        "featured": True, "verified": True, "gallery": [],
    },
    {
        "id": "t-kavya-iyer", "name": "Kavya Iyer", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "Carnatic vocalist & music teacher, gently guiding beginners into ragas and rhythm.",
        "qualifications": ["Sangeet Visharad"], "experience_years": 12,
        "subjects": ["Vocal", "Harmonium"], "categories": ["music"],
        "languages": ["English", "Tamil", "Hindi"], "city": "Chennai", "locality": "T Nagar",
        "fee_per_hour": 500, "modes": ["online", "offline"], "rating": 5.0, "reviews_count": 54,
        "featured": False, "verified": True, "gallery": [],
    },
    {
        "id": "t-vikram-singh", "name": "Vikram Singh", "gender": "male",
        "avatar_url": "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=600",
        "cover_url": "https://images.unsplash.com/photo-1614850523011-8f49ffc73908?w=1200",
        "bio": "IAS aspirant mentor — cleared Prelims twice. Simplifies GS, current affairs & essay writing.",
        "qualifications": ["MA Political Science, JNU"], "experience_years": 4,
        "subjects": ["General Studies", "Current Affairs", "Essay"], "categories": ["upsc"],
        "languages": ["English", "Hindi"], "city": "Delhi", "locality": "Karol Bagh",
        "fee_per_hour": 900, "modes": ["online"], "rating": 4.6, "reviews_count": 41,
        "featured": False, "verified": True, "gallery": [],
    },
    {
        "id": "t-neha-patel", "name": "Neha Patel", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "Certified yoga instructor blending Ashtanga & mindfulness. Small batches, big transformations.",
        "qualifications": ["RYT-500"], "experience_years": 7,
        "subjects": ["Yoga", "Meditation", "Pranayama"], "categories": ["yoga", "fitness"],
        "languages": ["English", "Gujarati", "Hindi"], "city": "Ahmedabad", "locality": "Bodakdev",
        "fee_per_hour": 400, "modes": ["online", "offline"], "rating": 4.9, "reviews_count": 89,
        "featured": True, "verified": True, "gallery": [],
    },
    {
        "id": "t-siddharth-rao", "name": "Siddharth Rao", "gender": "male",
        "avatar_url": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600",
        "cover_url": "https://images.unsplash.com/photo-1614850523011-8f49ffc73908?w=1200",
        "bio": "SSC & Banking exam specialist. Quant & Reasoning taught with shortcut techniques.",
        "qualifications": ["B.Com, Delhi University"], "experience_years": 6,
        "subjects": ["Quantitative Aptitude", "Reasoning", "English"],
        "categories": ["ssc", "banking"], "languages": ["English", "Hindi"],
        "city": "Mumbai", "locality": "Andheri", "fee_per_hour": 600,
        "modes": ["online", "offline"], "rating": 4.5, "reviews_count": 63,
        "featured": False, "verified": True, "gallery": [],
    },
    {
        "id": "t-meera-desai", "name": "Meera Desai", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "Kathak dancer & choreographer, teaching kids and adults with joy-first pedagogy.",
        "qualifications": ["Nritya Visharad"], "experience_years": 9,
        "subjects": ["Kathak", "Bollywood", "Contemporary"], "categories": ["dance"],
        "languages": ["English", "Hindi", "Marathi"], "city": "Pune", "locality": "Kothrud",
        "fee_per_hour": 550, "modes": ["offline"], "rating": 4.8, "reviews_count": 47,
        "featured": False, "verified": True, "gallery": [],
    },
    {
        "id": "t-aditya-mishra", "name": "Aditya Mishra", "gender": "male",
        "avatar_url": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600",
        "cover_url": "https://images.unsplash.com/photo-1614850523011-8f49ffc73908?w=1200",
        "bio": "Fine artist teaching watercolors, sketching, and digital art. Every stroke tells a story.",
        "qualifications": ["MFA, JJ School of Art"], "experience_years": 11,
        "subjects": ["Watercolor", "Sketching", "Digital Art"],
        "categories": ["art"], "languages": ["English", "Hindi"], "city": "Mumbai",
        "locality": "Bandra", "fee_per_hour": 750, "modes": ["online", "offline"],
        "rating": 4.7, "reviews_count": 58, "featured": True, "verified": True, "gallery": [],
    },
    {
        "id": "t-riya-ghosh", "name": "Riya Ghosh", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "CBSE Mathematics teacher for classes 8–12. Concept clarity through interactive whiteboarding.",
        "qualifications": ["M.Sc Mathematics"], "experience_years": 14,
        "subjects": ["Mathematics"], "categories": ["school"],
        "languages": ["English", "Bengali", "Hindi"], "city": "Kolkata", "locality": "Salt Lake",
        "fee_per_hour": 450, "modes": ["online", "offline"], "rating": 4.8, "reviews_count": 132,
        "featured": False, "verified": True, "gallery": [],
    },
    {
        "id": "t-tanya-bhalla", "name": "Tanya Bhalla", "gender": "female",
        "avatar_url": "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=600",
        "cover_url": "https://images.unsplash.com/photo-1557683316-973673baf926?w=1200",
        "bio": "Personality development & communication coach for teens and working professionals.",
        "qualifications": ["MBA, XLRI"], "experience_years": 5,
        "subjects": ["Communication", "Public Speaking", "Interview Prep"],
        "categories": ["personality", "spoken-english"], "languages": ["English", "Hindi"],
        "city": "Hyderabad", "locality": "Gachibowli", "fee_per_hour": 850,
        "modes": ["online"], "rating": 4.9, "reviews_count": 71, "featured": True, "verified": True,
        "gallery": [],
    },
]


@app.on_event("startup")
async def seed_db():
    # Seed tutors
    if await db.tutors.count_documents({}) == 0:
        await db.tutors.insert_many(TUTORS_SEED)
        logger.info(f"Seeded {len(TUTORS_SEED)} tutors")
    # Seed categories (so admin can delete/edit them)
    if await db.categories.count_documents({}) == 0:
        await db.categories.insert_many([{**c} for c in CATEGORIES_SEED])
        logger.info(f"Seeded {len(CATEGORIES_SEED)} categories")
    # Seed cities into config
    if await db.config.count_documents({"key": "cities"}) == 0:
        await db.config.insert_one({"key": "cities", "value": ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Kolkata", "Ahmedabad", "Jaipur", "Kochi"]})
        logger.info("Seeded cities")
    # Seed admin
    admin = await db.users.find_one({"email": ADMIN_EMAIL})
    if not admin:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": ADMIN_EMAIL,
            "name": "Vidyalink Admin",
            "city": "Bengaluru",
            "role": "admin",
            "hashed_password": hash_password(ADMIN_PASSWORD),
            "wishlist": [],
            "avatar_url": None,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        logger.info("Seeded admin user")


@app.on_event("shutdown")
async def shutdown():
    client.close()
