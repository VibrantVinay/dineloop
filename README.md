# DineLoop

Multi-tenant **QR Guest Retention, Loyalty, Marketing Automation & Hospitality Operations SaaS** built for Indian restaurants, cafés, QSRs, and boutique hotels.

Designed with a **Warm Cream Editorial** interface (`#FAF7F2` canvas, `#FFFFFF` elevated cards, `#B88B32` champagne gold & `#1D7A6E` emerald teal accents), with a toggleable **Dark Gold Luxury** preset in Settings.

---

## Core Capabilities

- **3-Field QR Guest Capture (`/r/[qrCode]`)**: Name, Phone (`+91` / E.164), and Birthday (Day & Month only - never birth year), plus a separate pre-unchecked DPDP promotional consent checkbox.
- **Time-Locked Next-Visit Vouchers (`/v/[voucherCode]`)**: Unique single-use codes (`DL-XXXX`) locked for 4–12 hours by default to protect current-bill margins.
- **Atomic Cashier PIN Verification (`/staff/verify`)**: 4-digit staff PIN + POS invoice # inside a PostgreSQL transaction (`WHERE status IN ('ACTIVE','LOCKED')` + unique `Redemption.voucherId`) preventing double redemption.
- **India Compliance Built-In**: DPDP consent snapshot log, instant `STOP` opt-out webhook (`/api/webhooks/messaging/inbound`), right-to-erasure anonymization, CSV formula-injection neutralization, rolling 30-day promo cap, and TRAI DLT 10 AM–9 PM IST promo SMS curfew.
- **WhatsApp / SMS Messaging + Sandbox (`/app/messaging/sandbox`)**: Supports `SandboxAdapter`, `MetaWhatsAppAdapter`, `TraiDltSmsAdapter`, AND zero-fee click-to-send `wa.me` links built directly from your database.
- **Groq AI Concierge & Resend Email**: Server-side Groq chat assistant (`/api/public/concierge`) with strict anti-leak system rules + local fallback; Resend email notifications for low-rating manager alerts.
- **Restaurant & Hotel Ops Suite**: QR Studio with SVG/PNG/PDF printable table tents, Digital QR Menu (`/m/[slug]`) with Veg/Vegan/Jain filters & mock UPI checkout, Reviews inbox (`/f/[token]`), Hotel In-Room QR Hub (`/h/[slug]/[roomNo]`), Contactless Pre-Arrival Check-In (`/stay/[token]`), Housekeeping Board (`/staff/housekeeping`), Wi-Fi Captive Portal (`/wifi/[slug]`), Analytics ROI Waterfall, and Super-Admin Console (`/admin`).

---

## Local Setup

```bash
# 1. Start PostgreSQL (or point DATABASE_URL & DIRECT_URL at Supabase)
docker-compose up -d

# 2. Copy env template & fill secrets (never commit .env.local!)
cp .env.example .env.local

# 3. Install, push schema, and seed demo data
npm install
npm run db:push
npm run db:seed

# 4. Run dev server
npm run dev
```

---

## Seeded Demo Accounts

| Role | Email | Password | Notes |
| --- | --- | --- | --- |
| Super Admin | `admin@dineloop.in` | `Admin@2026!` | Platform console (`/admin`) |
| Spice Courtyard Owner | `owner@spicecourtyard.in` | `Owner@2026!` | Restaurant dashboard (`/app`) |
| Spice Courtyard Cashier | `cashier@spicecourtyard.in` | `Staff@2026!` | Counter verify (`/staff/verify`), **PIN: `1234`** |
| Malabar Crest Resort Owner | `owner@malabarcrest.in` | `Owner@2026!` | Hotel suite (`/app/hotel`) |

Demo vouchers pre-seeded: `DL-8492` (`ACTIVE`), `DL-5120` (`ACTIVE`), `DL-7731` (`LOCKED`).

---

## Tests & Build

```bash
npm run typecheck
npm test
npm run build
```

---

## Vercel + Supabase Deployment Checklist

1. Create a PostgreSQL project in **Supabase**.
2. Set environment variables in **Vercel**:
   - `DATABASE_URL` (Supabase Transaction Pooler URI with `?pgbouncer=true`)
   - `DIRECT_URL` (Supabase Direct connection URI for migrations)
   - `SESSION_SECRET`, `ENCRYPTION_KEY`, `CRON_SECRET`
   - `GROQ_API_KEY` (optional - enables live AI Concierge)
   - `RESEND_API_KEY` (optional - enables live low-rating email alerts)
   - `NEXT_PUBLIC_APP_URL` (your deployed Vercel URL)
3. Run `npm run db:push && npm run db:seed` against Supabase.
4. `vercel.json` schedules `/api/internal/cron/daily` daily at `03:30 UTC` (`09:00 AM IST`).
