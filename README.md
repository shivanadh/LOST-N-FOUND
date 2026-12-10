# The Lost & Found Detective

> **"Every lost item has a way home."**

An intelligent, multi-agent AI Lost & Found investigation platform for universities, colleges, and large campuses—built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Google Gemini**, and **Firebase**.

---

## Features

- **7-Agent AI Orchestration Pipeline**:
  1. **Image Intelligence Agent** — Multimodal photo analysis via Gemini (`gemini-2.5-flash`) with deterministic fallback.
  2. **Description Analysis Agent** — Synonym normalization, attribute extraction, and conflict detection.
  3. **Location & Time Agent** — Campus zone proximity & realistic movement time-window scoring.
  4. **Match Detection Agent** — Transparent weighted scoring (`35%` visual, `30%` semantic, `15%` location, `15%` time, `5%` category) with candidate bands (`HIGH_PRIORITY` 85–100, `POTENTIAL` 65–84, `LOW_PRIORITY` <65).
  5. **Ownership Verification Agent** — Generates item-specific private questions and evaluates claimant responses without ever exposing private answers.
  6. **Notification Agent** — Deduplicated match, verification, recovery, and suspicious-activity alerts.
  7. **Recovery Coordinator Agent** — Enforces the 11-state investigation state machine and issues unique handover codes (`LFD-XXXXXX`).
- **Role-Based Access & Security**:
  - Student/Claimant, Student/Finder, and Campus Administrator roles.
  - HTTP-only HMAC-SHA256 signed session cookies, Zod input validation, rate limiting, and strict stripping of `privateVerificationDetails` from public APIs.
  - Production `firestore.rules` and `storage.rules`.
- **Clearly Labeled DEMO MODE**:
  - Works out of the box without external API keys using deterministic fallbacks and seeded campus data, plus a **One-Click Live Demo** on the landing page.

---

## Demo Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Student / Claimant** | Aarav Sharma | `aarav.sharma@university.edu` | `DemoStudent!2026` |
| **Student / Finder** | Maya Patel | `maya.patel@university.edu` | `DemoFinder!2026` |
| **Campus Administrator** | Officer Vikram Rao | `security.admin@university.edu` | `DemoAdmin!2026` |

You can also click **One-Click Demo Accounts** on `/auth` or **One-Click Live Demo** on `/`.

---

## Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for Demo Mode)
cp .env.example .env.local

# 3. Run development server
npm run dev
```

Open `http://localhost:3000`.

### Scripts

- `npm run dev` — Start Next.js development server
- `npm run build` — Build production bundle
- `npm run typecheck` — Run TypeScript strict type checking (`tsc --noEmit`)
- `npm test` — Run Vitest unit & integration test suite

---

## Deployment

1. Provision a Firebase project (Auth, Firestore, Storage, Cloud Messaging) and deploy `firestore.rules` and `storage.rules` using `firebase deploy --only firestore:rules,storage`.
2. Obtain a server-side `GEMINI_API_KEY` from Google AI Studio.
3. Deploy the Next.js app to Vercel or Google Cloud Run with all variables from `.env.example` configured (never expose `GEMINI_API_KEY` or `SESSION_SECRET` with `NEXT_PUBLIC_`).

---

## Documentation

- [Architecture & 7-Agent Workflow](docs/ARCHITECTURE.md)
- [Database Schema & Security Model](docs/DATABASE_SCHEMA.md)
