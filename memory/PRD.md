# Vidyalink — Product Requirements (v1 MVP)

## Overview
Vidyalink is a modern tutor marketplace mobile app similar to UrbanPro but with a cleaner, faster, city-first UX. Users can discover verified tutors across 18 categories, filter by city/mode/rating/fees, view rich tutor profiles, and book free demo classes instantly.

## Stack
- **Frontend:** React Native (Expo SDK 54) + expo-router (file-based routing)
- **Backend:** FastAPI + motor async MongoDB driver + JWT auth + bcrypt
- **Storage:** MongoDB (users, tutors, bookings, reviews collections)
- **Fonts:** Plus Jakarta Sans (display) + Manrope (body) via jsdelivr fontsource CDN
- **Design tokens:** Premium blue & white Material 3 palette (`brand: #005B9F`), 20px radius cards

## Roles (v2)
- **Student** — full feature set below
- **Tutor** — full self-service: apply from Student profile, dedicated tab group `/(tutor)` with Dashboard / Bookings / Profile
- **Admin** — seeded (`admin@vidyalink.app / Admin@12345`); no admin-facing UI yet

## v1 Features Shipped
- Splash → Onboarding → Sign-up / Sign-in (JWT email/password)
- Home: Hero search, city chip, 18 category chips, Featured tutors carousel, Trending-in-city vertical list
- Search: Live query search + Filters modal (city, mode, min rating, max fees) with active-filter badge
- Tutor Profile: Cover + portrait, bio, qualifications, details (city/modes/languages), reviews, sticky "Book Demo" CTA
- Book Free Demo: Bottom sheet — pick mode, slot, note → confirmation screen (MOCKED: no payment gateway, `fee=0, type='demo'`)
- Bookings tab: Upcoming/History segmented control, cancel action
- Wishlist: Heart toggle on tutor rows and tutor profile; view in Profile tab
- Profile: User info, wishlist, "Become a tutor" CTA, sign out

## v2 Features Shipped (Tutor Onboarding + Dashboard)
- "Become a tutor" from Student Profile → single-page apply form (`/tutor-apply`) with photo picker (expo-image-picker), bio, qualifications, subjects, categories multi-select, mode, city/locality, fee
- Successful apply promotes `user.role = 'tutor'` and routes to `/(tutor)` tab group
- **Tutor Dashboard** — hero (verified/pending chip), 4-stat KPI grid (bookings, completed, earnings, rating), upcoming bookings preview, quick actions
- **Tutor Bookings** — segmented Upcoming / Completed / Cancelled; tutor can mark bookings completed or cancel
- **Tutor Profile Editor** — edit bio/fee/experience/locality, sign out
- Booking creation now stamps `tutor_user_id` + `fee_per_hour` on the booking so tutors see their inbound bookings
- Role-based post-login routing (`app/index.tsx` sends tutors to `/(tutor)`, students to `/(tabs)`)

## Backend endpoints (all under `/api`)
```
POST /auth/register                → 200 {access_token, user}
POST /auth/login                   → 200 {access_token, user} | 401
GET  /auth/me                      → 200 user  (Bearer required)
GET  /categories                   → 200 [18 categories]
GET  /cities                       → 200 [10 Indian cities]
GET  /tutors                       → 200 [tutors] (filters: q, category, city, mode, min_rating, max_fee, featured, limit)
GET  /tutors/{id}                  → 200 tutor + reviews[]
POST /bookings                     → 200 booking (Bearer required)
GET  /bookings                     → 200 [user bookings] (Bearer required)
DELETE /bookings/{id}              → 200 {ok:true}
POST /wishlist/toggle              → 200 {action, wishlist[]}
GET  /wishlist                     → 200 [tutors]
POST /reviews                      → 200 review (Bearer required)

# Tutor self-service (v2)
POST /tutor/apply                  → 200 tutor (Bearer required; promotes user to role=tutor)
GET  /tutor/me                     → 200 tutor | 404
PATCH /tutor/me                    → 200 tutor
GET  /tutor/bookings                → 200 [bookings for this tutor]
PATCH /bookings/{id}/status        → 200 booking (completed=tutor only; cancel by either party)
GET  /tutor/earnings                → 200 {total_bookings, completed_bookings, upcoming_bookings, earnings_total, rating, reviews_count}
```

## Seeded data
- **12 tutors** across categories JEE/NEET/Coding/UPSC/IELTS/Music/Dance/Yoga/SSC/Banking/Art/PersonalityDev/School
- **18 categories** with Ionicon + brand color per category
- **10 cities** for filter chip UI
- **1 admin** user

## Test results
- Backend: **33/33 pytest cases passing** (19 student + 14 tutor)
- Frontend v1: **12/12 E2E flows validated**
- Frontend v2 (tutor flow): **all critical paths validated** — apply, dashboard, bookings, profile edit, sign-out, role-based routing

## Explicitly out of scope (roadmap in priority order chosen by user)
- **(d) Admin panel UI** — verification queue, commission, coupons, banners, CMS, reports
- **(c) Real payments** (Razorpay / Stripe / UPI) — currently MOCKED
- **(e) Emergent Google OAuth** — one-tap sign-in
- **(b) Chat, voice/video call** — WebSocket chat + image/PDF sharing
- Tutor KYC image upload (Aadhaar/PAN) — currently only avatar upload
- Google Maps, distance calculation
- Push notifications, SMS, email
- Phone OTP / Apple login
- Multi-language i18n
- Referral program, promo codes, premium membership
- AI recommendations / voice search
