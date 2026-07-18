# Vidyalink — Product Requirements (v1 MVP)

## Overview
Vidyalink is a modern tutor marketplace mobile app similar to UrbanPro but with a cleaner, faster, city-first UX. Users can discover verified tutors across 18 categories, filter by city/mode/rating/fees, view rich tutor profiles, and book free demo classes instantly.

## Stack
- **Frontend:** React Native (Expo SDK 54) + expo-router (file-based routing)
- **Backend:** FastAPI + motor async MongoDB driver + JWT auth + bcrypt
- **Storage:** MongoDB (users, tutors, bookings, reviews collections)
- **Fonts:** Plus Jakarta Sans (display) + Manrope (body) via jsdelivr fontsource CDN
- **Design tokens:** Premium blue & white Material 3 palette (`brand: #005B9F`), 20px radius cards

## Roles (v1)
- **Student** — primary role, full feature set below
- **Tutor** — data only (seeded); no tutor-facing UI in v1
- **Admin** — seeded (`admin@vidyalink.app / Admin@12345`); no admin-facing UI in v1

## v1 Features Shipped
- Splash → Onboarding → Sign-up / Sign-in (JWT email/password)
- Home: Hero search, city chip, 18 category chips, Featured tutors carousel, Trending-in-city vertical list
- Search: Live query search + Filters modal (city, mode, min rating, max fees) with active-filter badge
- Tutor Profile: Cover + portrait, bio, qualifications, details (city/modes/languages), reviews, sticky "Book Demo" CTA
- Book Free Demo: Bottom sheet — pick mode, slot, note → confirmation screen (MOCKED: no payment gateway, `fee=0, type='demo'`)
- Bookings tab: Upcoming/History segmented control, cancel action
- Wishlist: Heart toggle on tutor rows and tutor profile; view in Profile tab
- Profile: User info, wishlist, sign out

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
```

## Seeded data
- **12 tutors** across categories JEE/NEET/Coding/UPSC/IELTS/Music/Dance/Yoga/SSC/Banking/Art/PersonalityDev/School
- **18 categories** with Ionicon + brand color per category
- **10 cities** for filter chip UI
- **1 admin** user

## Test results
- Backend: **19/19 pytest cases passing**
- Frontend: **12/12 E2E flows validated by testing agent**

## Explicitly out of scope for v1 (roadmap)
- Tutor role UI (KYC, dashboard, calendar, earnings, wallet)
- Admin panel UI (verification, commission, coupons, banners, CMS, reports)
- Real payments (Razorpay/Stripe/UPI) — currently MOCKED
- Chat, voice/video call — not implemented
- Google Maps, distance calculation — not implemented
- Push notifications, SMS, email — not implemented
- Phone OTP / Google / Apple login — not implemented (only JWT email/password)
- Multi-language i18n
- Referral program, promo codes, premium membership
- AI recommendations / voice search
