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

## What's new (v3)
- Navigation: Home · Budget (Income / Costs / Savings) · **Spend** (centre button) · Insights (Forecast / Year summary) · To-do.
- **Spending log**: add what you both spent each day (Save + next for quick entry, or "Spent nothing"). Compared against the plan, with a month-end pace estimate.
- **End-of-day reminder**: the server pushes "How much did you spend today?" at the time set in Settings (Addis Ababa time), only to whoever hasn't logged that day. Tapping it opens the add screen. Needs reminders turned on in To-do on each phone.
- **Salaries by Ethiopian or Gregorian date** (e.g. Hidar 23). Each Gregorian month gets exactly one paycheck; a payday on the last day of a month counts for the next.
- **Loans**: same amount every month, or set each month's payment yourself.
- **Equb**: monthly/weekly contribution, members, our turn month, where the payout goes.
- **"Sometimes" categories** (social, entertainment): set aside monthly; unused money stays in the pot.
- **Emergency fund**: mark a savings goal; target = 3/6/12 months of your real costs.
- **Year summary**: income, logged vs planned spending, savings growth, loans, equb.
- "Where the money goes" is closed by default.
- New doc types: `spend`, `equb` (no migration needed). Backend: new `Meta` collection for reminder bookkeeping.

## v4
- Salary pay changes: Edit salary → "Change pay (drop or raise)" by % or ETB with a reason, either **only this month** (e.g. health insurance −10%) or **from this month on** (raise, permanent cut). History of lasting changes is listed and removable. Loan→savings shares use the usual pay, so one-month changes don't affect them.

## v5
- Groceries and Asbeza merged: **Asbeza** is one monthly budget (Budget → Costs). Ticking an item as bought logs it as Asbeza spending, so "left from the budget" goes down (unticking undoes it). Anything logged as Asbeza in Spend also counts. Home shows "Asbeza left". Old "Groceries" spending entries are counted as Asbeza.

## v6
- Home: **Money free right now** = income received so far (after 10%) − savings, loans & equb − logged spending, plus what's still coming and an end-of-month estimate.
- Savings has three sections: **Emergency fund** (its own section, target = 3/6/12 months of costs), **Short-term** (target + number of months, monthly amount calculated) and **Ongoing**.
- Any saving can start in a future month ("Plan it"); it appears when you reach that month.
- **Where does the money come from?** when creating/editing a saving: from left over and/or cut from other savings while it runs. Cuts return automatically when it ends.
- **Split freed money** across several savings (in %) when a loan, equb, short-term saving or a cost with an end month finishes. Old single targets still work.
- Forecast only uses a category's real average once it has been logged in 2+ months.

## v7
- Finished loans, equbs, short-term savings and ended costs disappear from the months after they finish (go back to an earlier month to edit or delete them).
- Chips (small labels) have more padding and wrap cleanly.
- Equb chip says "Collected" / "Our turn this month" relative to the month you're viewing.
