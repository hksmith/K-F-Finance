# K&F Finance
Backend (Node/Express + MongoDB) in `backend/`, frontend (React + Vite PWA) in `frontend/`.

## Backend on Render
1. New **Web Service** → root dir `backend`, build `npm install`, start `npm start`.
2. Env vars: copy `backend/.env.example`. Create VAPID keys with `npx web-push generate-vapid-keys`.
3. Render free tier sleeps: ping `https://YOUR-API/api/health` every 5 min (UptimeRobot) or reminders will be late.

## Frontend
`cd frontend && cp .env.example .env` → set `VITE_API_URL` → `npm i && npm run dev` (deploy `npm run build` as a Render Static Site / Vercel).
Open the site on each phone → "Add to Home Screen". Open it once online before going offline. iPhone push needs iOS 16.4+ and the installed home-screen icon.

## What's new (v2)
- New UI: labeled fields, custom dropdowns, toggles and bottom-sheet forms. Tap any row to edit it.
- Salaries: recurring income with a pay day, a pay-day timeline and "Mark received". Other income counts for one month only.
  Old incomes that used to repeat show a yellow chip — tap and turn on "This is a salary" to convert them.
- Loans: choose a savings goal to receive the payment once the loan is paid off (same % of take-home pay).
- Plans → Forecast: 12/24-month savings projection with interest, inflation (Settings), per-item grocery price trends, likely ranges and goal dates.
- No backend changes needed (new doc types `salary` and `setting` use the same sync).
