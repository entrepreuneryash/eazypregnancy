# Custom Firebase & GCP Deployment Guide

The **eazyPregnancy** app and **`/admin`** console currently run on a clean `AdminConfigProvider` (`src/data/adminConfig.ts`) persisted in `localStorage` so every edit takes effect immediately with zero external setup or hardcoded credentials.

## 1. Provision Your Firebase & GCP Project
1. Create a GCP / Firebase project in the Firebase Console.
2. Enable **Firestore Database** and **Firebase Authentication** (Google Sign-In or Phone Auth as required).
3. Copy `.env.example` to `.env.local` and fill in your `VITE_FIREBASE_*` values.

## 2. Deploy Security Rules & Schema
Review `firebase-blueprint.json` and `firestore.rules` thoroughly before deploying to production:

```bash
firebase login
firebase use <your-project-id>
firebase deploy --only firestore:rules
```

## 3. Grant Real Admin Access (RBAC Custom Claim)
Admin writes in `firestore.rules` require the Firebase Auth custom claim `admin: true`—never check emails purely on the client. Run this once from a trusted server/GCP Cloud Shell with Firebase Admin SDK:

```js
import admin from 'firebase-admin';
admin.initializeApp();

await admin.auth().setCustomUserClaims('<ADMIN_USER_UID>', { admin: true });
```

## 4. Swap Local Storage for Firestore
Replace `loadAdminConfigFromStorage` and `saveAdminConfigToStorage` inside `src/data/adminConfig.ts` with Firestore reads/writes to:
- `/config/catalog`, `/config/trackers`, `/config/stages`, `/config/safety`
- `/programs/{programId}`
- `/content/{contentId}`
- `/auditLogs/{logId}` (append-only on every `/admin` save)

Private user check-ins and tracker entries should live strictly under `/users/{uid}/...` so admins never read individual health logs.

## 5. Build & Deploy Frontend
```bash
npm run build
```
Serve `dist/` with SPA fallback routing (so `/admin` resolves to `index.html`) via **Firebase Hosting** (`firebase.json` rewrites `**` → `/index.html`) or **GCP Cloud Run**.
