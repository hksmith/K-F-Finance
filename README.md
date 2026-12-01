# K&F Finance
Backend (Node/Express + MongoDB) in `backend/`, frontend (React + Vite PWA) in `frontend/`.

## Backend on Render
1. New **Web Service** → root dir `backend`, build `npm install`, start `npm start`.
2. Env vars: copy `backend/.env.example`. Create VAPID keys with `npx web-push generate-vapid-keys`.
3. Render free tier sleeps: ping `https://YOUR-API/api/health` every 5 min (UptimeRobot) or reminders will be late.

## Frontend
`cd frontend && cp .env.example .env` → set `VITE_API_URL` → `npm i && npm run dev` (deploy `npm run build` as a Render Static Site / Vercel).
Open the site on each phone → "Add to Home Screen". Open it once online before going offline. iPhone push needs iOS 16.4+ and the installed home-screen icon.
