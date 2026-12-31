# ElectroMart BD

Storefront and hardware-studio web application for ElectroMart BD, built by Hope Theory Labs.

## Tech Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS 4, `lucide-react`, `qrcode`
- **Server:** Express 4 (`server.ts`, run via `tsx` in development or Node in production)
- **Data & Auth:** Firebase (`firebase-applet-config.json`, `firestore.rules`)
- **AI:** `@google/genai` (server-side only via `GEMINI_API_KEY`)

## Local Setup

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env` and fill in values (never commit `.env`):
   - `GEMINI_API_KEY` — Server-side Gemini API key
   - `APP_URL` — Public URL of the app deployment
3. Start development server:
   ```bash
   npm run dev
   ```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx server.ts`) |
| `npm run lint` | Type-check with `tsc --noEmit` |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run build` | Build production assets into `dist/` |
| `npm run preview` | Preview built production bundle locally |
| `npm start` | Start server (`node server.ts`) |
| `npm run clean` | Remove build outputs |
