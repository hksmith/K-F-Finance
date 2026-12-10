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

## v8
- **Mark paid** on monthly costs (bills, loans, equb, every-month categories), like "Mark received" on salaries. Card headers show "3/7 paid · 6,750 to pay". Only for this month and earlier.
- "Money free right now" counts a cost ticked as paid as spent (without double counting if it was also logged) and lists what isn't paid yet.

## v9
- Salaries count as received **only after "Mark received"**. The pay day is just the expected date; a passed pay day shows "Waiting for (late)".
- Home card renamed **Money right now**: *In hand* = received this month (after 10%) − spent & paid so far; *Still promised* = savings + unpaid loans/equb + unused bills/budgets; plus an end-of-month estimate.

## v10
- **Mark saved** on every saving (including the emergency fund) for this month and earlier. Saved amounts move from "Still promised" to "Spent, paid & saved" in Money right now.
- Home **checklist**: "This month: 3 of 14 done" — salaries received, costs/loans/equb paid, savings saved — with what's not done yet.
- "Worth a look" savings tip only shows when you're meaningfully below 20% (more than 1% of pay or 500 ETB short) and says how much more is needed.

## v11
- **Asbeza purchases**: ticking an item opens "how much now?" (default: what's left) and price per unit (default: planned price). Buy in parts (3 of 6 kg), at different prices; each purchase is logged as Asbeza spending and can be fixed or removed later. "Bought all" for one-tap buying.
- Next month's price starts from the average price you really paid; price trends use real prices.
- **Reorder** the Asbeza list (Reorder → ▲▼). Usual items remember the order.
- **Bills**: add your own (name, amount, "follows prices"), tap any bill to edit, remove built-in ones you don't have (with "Bring back"). New doc type `bill`.

## v12
- Bills & fixed costs: "Mark paid" chips replaced by a big tick box on the left of each bill (green ✓ + "Paid", or "Not paid yet"). Future months show the bill icon instead. Long names wrap instead of being cut.

## v12.1
- More reliable updates: the app always fetches the newest page from the server (not the phone's cache), deletes old saved copies, checks for updates whenever it's opened, and reloads itself once when a new version is installed.
- Settings shows the **App version** so you can check which version the phone is running.

## v12.2
- Back to the **"Mark paid" button** design for bills (tick boxes removed), made to fit narrow phones: buttons, "Follows prices" and names no longer break onto two lines; slightly narrower amount box and tighter spacing under 380px wide.
- Keeps the v12.1 update fix. Settings → App version shows v12.2.

## v13
- **One-time costs** (Budget → Costs): name, amount, month, and **where the money comes from** — left over (automatic remainder, warns if the month doesn't have enough), a saving (taken from its balance that month; warns if the saving won't have enough), extra income (gift, bonus) or other money (cash at home, borrowed). Mix any of them.
- Shows in that month's plan, can be marked paid and logged in Spend, appears in the forecast's "What changes", and the saving shows "−X for …". One-time costs don't raise the emergency-fund target. New doc type `once`.

## v13.1
- One-time costs can be paid **from this month's income**: pick an "Other income this month" entry (bonus, side job…). Shows how much of it is still free after the 10% and other one-time costs; the Income row shows "5,000 for Birthday". "Extra income" renamed **Gift / extra money** (money not entered in Income).

## v14
- **Bills: how much was paid.** "Mark paid" still marks the planned amount in one tap; tap "✓ Paid" to change the amount (e.g. 850 of 900) or unmark. Paying less leaves the difference free that month.
- **Savings: "Use money"** takes money out of a saving (amount + what for). The balance drops and the rest carries to next month. Emergency fund has "Use in an emergency".
- **Categories: used & left.** "Add what we used" logs spending in that category; "Mark all used" (every-month) with editable amount. Shows "Used X of Y · Z left → moves to next month" and next month starts with "+Z from last month". Every-month categories start rolling over from the first month you record a use.
- Equb payout shown as a clean green line instead of a squeezed pill; long sub-lines wrap.

## v15
- Asbeza **birr items** can be paid in parts: "Paid 200 of 600 · 400 left" with the half tick, like kg items. "Pay the rest" / "Add X ETB".
- **"That's all, we don't need the rest"** finishes an item that was bought for less than planned (birr or kg); the rest no longer counts as "still to buy". "Put the rest back on the list" undoes it.

## v15.1
- Fixes the v15 build error (extra `};` in `frontend/src/calc.js`).

## v16
- **Mark paid** (bills) and **Mark all used** (every-month categories) now open a small screen: **Paid in full (X)** in one tap, or type a different amount. The chip shows "✓ Paid 900" or "✓ Paid 300 of 350"; tap it to change or choose "Not paid".

## v17
- **Spend log and paid/used are one number.** Spending logged in Spend for a bill or category shows on it ("Used 60 of 1,800"). "Paid in full" / a total amount includes what was already logged (no double counting). Home, Budget, Spend and the year summary all use the same amount.
