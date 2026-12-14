# FitOn.lk — Sri Lanka's Multi-Vendor AI Fashion Marketplace

A full-stack Next.js (App Router, TypeScript, Tailwind CSS) multi-vendor unisex clothing marketplace built for Sri Lanka with:

- **Customer Body Measurement Profiles** (Height, Weight, Shoulder, Chest, Waist, Hip, Arm/Sleeve, Fit Preference)
- **Smart Measurement Fit Engine** (Compares customer measurements against each brand's exact XS–XXL cm specs and recommends the best size with a part-by-part breakdown)
- **Hybrid Camera AR + AI Virtual Try-On Studio** (`/try-on`):
  - **Live Camera AR Overlay** scaled dynamically to the user's exact measurements vs garment measurements
  - **Capture & Generate AI Fit-On** with pluggable **Google Gemini API** (`GEMINI_API_KEY`) for photorealistic virtual try-on, plus zero-cost Smart Measurement Composite fallback out of the box
- **Multi-Vendor Seller Portal** (`/seller`): Any Sri Lankan clothing brand can register, upload garments with exact size-by-size cm measurements, manage orders, and track net earnings
- **Super Admin Commission Dashboard** (`/admin`): Approve/suspend brands, configure global commission % (default 10%), track platform commission profit (LKR), and manage seller payouts

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Demo Accounts (1-Click Sign In on `/auth`)

| Role | Email | Password |
|------|-------|----------|
| **Customer** (saved measurements) | `kasun@fiton.lk` | `customer123` |
| **Seller Brand** (Colombo Loom) | `seller@colomboloom.lk` | `seller123` |
| **Super Admin** (Platform Owner) | `admin@fiton.lk` | `admin123` |

## Enabling Photorealistic Gemini AI Virtual Try-On

Create a `.env.local` file in the project root:

```env
GEMINI_API_KEY=your_google_gemini_api_key
```

Restart `npm run dev` — the `/try-on` studio will automatically upgrade from Smart Measurement Composite mode to live Gemini Generative AI Virtual Try-On.
