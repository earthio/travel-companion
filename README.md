# Travel Companion

Personal offline-first Progressive Web App (PWA) designed for iPhone travel in Japan. Built with React, TypeScript, Vite, and Tailwind CSS v4.

## Features

- **Itinerary**: Day-by-day trip cards (sample Osaka & Kyoto 4D3N data), add/edit/delete days and activities, completion checkboxes, one-tap copy Booking Ref, and sanitized Google Maps links.
- **Order Cards**: Full-screen high-contrast Japanese cards to show restaurant staff (pinned defaults: no sugar / no spicy & no offal, plus presets and custom cards), with dark/light contrast and 90° rotate toggles.
- **Budget**: Track expenses in JPY with live THB conversion using a configurable exchange rate, single-pass category breakdown, progress bar, and inline editing.
- **Checklist**: Categorized packing checklist with progress bar, quick add, delete, and reset checks.
- **Offline & iPhone PWA**: All data persists in `localStorage` with JSON Export/Import backup, light/dark/system themes, `manifest.json`, separate `any`/`maskable` icons, Apple Touch Icon, and a deterministic network-first Service Worker (`dist/sw.js`).
- **Vercel Cloud Sync**: Optional cross-device sync using a Sync Code backed by a **Private Vercel Blob** store (`GET`/`POST /api/sync`).

## Local Development

```bash
npm install
npm run dev
```

To test `/api/sync` locally:
- Run `vercel dev` (recommended with a linked Vercel Blob store), **or**
- Set `VITE_API_PROXY=http://localhost:3000` before `npm run dev` to proxy `/api/*`.

## Tests, Typecheck & Build

```bash
npm test
npm run typecheck
npm run build
```

## Vercel Cloud Sync Setup

1. Create a **Private** Vercel Blob store in your project dashboard (e.g., `travel-companion-sync`, region `sin1`).
2. Connect it to the Vercel project so `BLOB_READ_WRITE_TOKEN` is provisioned automatically.
3. Deploy to Vercel (`main` branch auto-deploys).

## Install on iPhone

Open the deployed HTTPS URL in Safari, tap **Share**, and select **Add to Home Screen**.
