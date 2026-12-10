# Google Cloud & Firebase Setup Guide

This guide explains how to transition **The Lost & Found Detective** from Demo Mode to live Google Cloud integration without modifying application code.

---

## Step 1: Create `.env.local`

```powershell
Copy-Item .env.example .env.local
```

---

## Step 2: Obtain Google Gemini API Key

1. Open [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Click **Create API Key** and select your Google Cloud project.
3. Paste the key into `.env.local`:
   ```env
   GEMINI_API_KEY=your_server_side_gemini_key
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
   > **Security**: Never prefix this key with `NEXT_PUBLIC_`. It is only read by server-side API routes and agents.

---

## Step 3: Create & Configure Firebase Project

1. Open [Firebase Console](https://console.firebase.google.com/) and create a project.
2. **Authentication**:
   - Go to **Build → Authentication → Sign-in method**.
   - Enable **Google** and **Email/Password**.
   - Add `localhost` (and your production domain) to **Authorized domains**.
3. **Cloud Firestore**:
   - Go to **Build → Firestore Database → Create database**.
   - Deploy `firestore.rules` from this repo:
     ```bash
     firebase deploy --only firestore:rules
     ```
4. **Firebase Storage**:
   - Go to **Build → Storage → Get started**.
   - Deploy `storage.rules` from this repo:
     ```bash
     firebase deploy --only storage
     ```
5. **Register Web App & Copy Config**:
   - Go to **Project Settings → General → Your apps → Web (`</>`)**.
   - Copy the config values into `.env.local`:
     ```env
     NEXT_PUBLIC_FIREBASE_API_KEY=
     NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
     NEXT_PUBLIC_FIREBASE_PROJECT_ID=
     NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
     NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
     NEXT_PUBLIC_FIREBASE_APP_ID=
     ```
6. **Optional — Cloud Messaging (FCM) & Google Maps**:
   - Generate a Web Push certificate key pair in **Project Settings → Cloud Messaging** for `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.
   - Create a Maps JavaScript/Embed API key in Google Cloud Console for `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`.

---

## Step 4: Set Production Security & Mode Flags

1. Generate a strong random `SESSION_SECRET`:
   ```bash
   openssl rand -hex 32
   ```
2. Set `NEXT_PUBLIC_DEMO_MODE=false` in `.env.local`.
   - When `NEXT_PUBLIC_DEMO_MODE=false`, local JSON fallback (`.data/db.json`) and one-click Demo Logins are **strictly disabled**.

---

## Step 5: Verify Configuration & Live Integrations

1. Run the configuration diagnostic script:
   ```bash
   npm run verify:config
   ```
2. Rebuild and start the server:
   ```bash
   npm run build
   npm run start
   ```
3. **Verification Checklist**:
   - **Health Check**: Open `http://localhost:3000/api/health` and confirm `services.demoMode` is `false` and `diagnostics.isProductionReady` is `true`.
   - **Firebase Auth**: Sign in with Google on `/auth` and verify `/api/auth/me` returns your profile.
   - **Firebase Storage + Gemini Vision**: Submit a Lost or Found report with a JPEG/PNG photo on `/report/lost`, then inspect `/investigations` to confirm the `Image Intelligence Agent` timeline badge shows **`Gemini AI`**.
   - **Firestore Persistence**: Verify documents appear in Firebase Console → Firestore (`lostReports`, `foundReports`, `investigations`) and that `foundReports/{id}/privateEvidence/details` is isolated from public reads.
