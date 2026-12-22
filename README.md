# Travel Companion

Personal offline-first Progressive Web App (PWA) designed for iPhone travel in Japan. Built with React, TypeScript, Vite, and Tailwind CSS v4.

## Features

- **Itinerary**: Day-by-day trip cards (sample Osaka & Kyoto 4D3N data), add/edit/delete days and activities, completion checkboxes, one-tap copy Booking Ref, and Google Maps links.
- **Order Cards**: Full-screen high-contrast Japanese cards to show restaurant staff (pinned defaults: no sugar / no spicy & no offal, plus presets and custom cards), with dark/light contrast and 90° rotate toggles.
- **Budget**: Track expenses in JPY with live THB conversion using a configurable exchange rate, category breakdown, progress bar, and inline editing.
- **Checklist**: Categorized packing checklist with progress bar, quick add, delete, and reset checks.
- **Offline & iPhone PWA**: All data persists in `localStorage` with JSON Export/Import backup, light/dark/system themes, `manifest.json`, Apple Touch Icon, and a generated Service Worker (`dist/sw.js`).

## Local Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Install on iPhone

Open the deployed HTTPS URL in Safari, tap **Share**, and select **Add to Home Screen**.
