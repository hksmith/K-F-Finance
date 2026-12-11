// All the money maths: month views, salaries (Gregorian or Ethiopian pay day), loans with custom schedules,
// equb, "sometimes" categories with pots, the daily spending log, emergency fund, forecast and yearly summary.
import { ecPayDates, ecLabel } from './ethiopian';

export const FIXED = ['Rent', 'Electricity', 'Water', 'Guard', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)', 'Wifi'];
// Costs that follow market prices (inflation). Rent, Guard and Wifi stay flat until you change them.
// Asbeza is one budget: the item list (groceries) and anything logged as Asbeza count against it
export const BILLS = FIXED.filter(k => k !== 'Asbeza');
export const PRICEY = new Set(['Electricity', 'Water', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)']);
export const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'pack', 'dozen', 'bottle', 'bag', 'birr'];
export const TITHE = 0.1;
// Typical month-to-month wobble of Ethiopian prices (CPI moved 0.4%-2.6% a month in 2026) - used for the "likely range".
const VOL = 0.035;

export const gt = g => (g.unit === 'birr' ? g.price : (g.qty || 1) * g.price);
// Asbeza items can be bought in parts at different prices: g.buys = [{ id, qty, price, sid (spend entry), date }]
// Old data (ticked before purchases existed) counts as one purchase of the whole item at the planned price.
export const buysOf = g => g.buys || (g.checked ? [{ id: 'legacy', qty: g.unit === 'birr' ? 1 : g.qty || 1, price: g.price, sid: g.sid }] : []);
export const buyAmt = (b, g) => (g.unit === 'birr' ? b.price : b.qty * b.price);
export const gStatus = g => {
  // birr items: "how much" is money (paid 200 of 600). Other items: quantity (3 of 4 kg).
  // g.closed = "that's all, we don't need the rest" → finished even if less than planned.
  const bs = buysOf(g), birr = g.unit === 'birr';
  const want = birr ? g.price || 0 : g.qty || 1;
  const got = birr ? sum(bs, b => b.price) : sum(bs, b => b.qty);
  const left = Math.max(0, Math.round((want - got) * 1000) / 1000);
  const closed = !!g.closed && bs.length > 0, rest = closed ? 0 : left;
  return { bs, birr, got, want, rest, closed, under: closed ? left : 0, done: bs.length > 0 && rest <= 0, part: bs.length > 0 && rest > 0,
    spent: sum(bs, b => buyAmt(b, g)), unlogged: sum(bs.filter(b => !b.sid), b => buyAmt(b, g)), restCost: bs.length ? (birr ? rest : rest * g.price) : gt(g) };
};
export const f = n => Math.round(n || 0).toLocaleString();
export const p2 = n => String(n).padStart(2, '0');
export const nowYM = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const idx = s => { const [y, m] = s.split('-'); return +y * 12 + +m; };
export const fromIdx = i => `${Math.floor((i - 1) / 12)}-${p2((i - 1) % 12 + 1)}`;
export const shift = (s, d) => fromIdx(idx(s) + d);
export const label = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); };
export const short = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'short', year: '2-digit' }).replace(' ', " '"); };
export const mon = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'short' }); };
export const ord = d => d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th');
export const daysIn = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m, 0).getDate(); };
export const sum = (a, k = x => x) => a.reduce((s, x) => s + (k(x) || 0), 0);

// The amount of a recurring item in a month: the latest "from this month on" change, else its base amount.
export const atMonth = (o, ym) => {
  const k = Object.keys(o.changes || {}).filter(c => c <= ym).sort().at(-1);
  return k ? { amount: o.changes[k], since: k } : { amount: o.amount || 0, since: null };
};

// ---------- salaries ----------
// Days (Gregorian) a salary arrives in month ym. Ethiopian pay days usually land once a month, sometimes 0 or 2 times.
export const payDates = (s, ym) => {
  if (!s.payDay) return [{ day: null }];
  if (s.cal === 'ec') return ecPayDates(ym, Math.min(30, s.payDay)).map(x => ({ day: x.early ? null : x.d, ec: x.ec, early: x.early, g: x }));
  return [{ day: Math.min(s.payDay, daysIn(ym)) }];
};
export const payText = s => (!s.payDay ? 'No pay day set' : s.cal === 'ec' ? `${ord(s.payDay)} of each Ethiopian month` : `${ord(s.payDay)} of each month`);

// ---------- loans ----------
export const loanPlan = l => (l.mode === 'custom' && l.plan?.length ? l.plan : Array.from({ length: l.months }, () => l.total / l.months));
export const loanTotal = l => sum(loanPlan(l));
export const payAt = (l, ym) => { const k = idx(ym) - idx(l.start); return k >= 0 && k < l.months ? loanPlan(l)[k] || 0 : 0; };
export const paidBy = (l, ym) => sum(loanPlan(l).slice(0, Math.max(0, idx(ym) - idx(l.start) + 1)));

// ---------- equb ----------
const PER_MONTH = { monthly: 1, weekly: 52 / 12 };
export const equbMonthly = q => q.amount * (PER_MONTH[q.freq] || 1);
export const equbMonths = q => (q.freq === 'weekly' ? Math.ceil(q.members * 12 / 52) : q.members);
export const equbEnd = q => shift(q.start, equbMonths(q) - 1);
export const equbPot = q => q.amount * q.members;
export const equbOn = (q, ym) => ym >= q.start && ym <= equbEnd(q);

// ---------- savings & "where freed money goes" ----------
export const skind = s => s.kind || (s.emergency ? 'emergency' : 'ongoing');
export const sOn = (s, ym) => ym >= (s.start || '0000-01') && (!s.end || ym <= s.end);
// Where money goes when something ends: [{ to: savingId, share: 0..1 }]. Old data stored a single id.
export const afterList = x => (Array.isArray(x?.after) ? x.after.filter(a => a.to && a.share > 0) : x?.after ? [{ to: x.after, share: 1 }] : []);
export const fundList = s => (s.fund || []).filter(a => a.from && a.amt > 0);

// ---------- one-time costs ----------
// { name, amount, ym, note, sources: [{ type: 'saving'|'income'|'other', amt, from (saving id), label }] } — the rest comes from left over
// type 'inc' = paid from an "other income" you already entered for that month: that money is already in the month's
// income, so it's part of left over (not extra money). 'income' = gift/extra money that isn't entered in Income.
export const onceSrcs = o => (o.sources || []).filter(x => x.amt > 0 && (x.type !== 'saving' || x.from) && (x.type !== 'inc' || x.incId));
export const onceCovered = o => Math.min(o.amount || 0, sum(onceSrcs(o).filter(x => x.type !== 'inc'), x => x.amt));
export const onceFromLeft = o => Math.max(0, (o.amount || 0) - onceCovered(o));

export function engine(docs) {
  const list = t => Object.entries(docs[t] || {}).map(([id, v]) => ({ id, ...v }));
  const settings = { inflation: 15, remind: true, remindAt: '21:00', ...(docs.setting?.main || {}) };
  const r = Math.pow(1 + settings.inflation / 100, 1 / 12) - 1; // monthly inflation
  const months = docs.month || {};
  const keys = Object.keys(months).sort();
  const now = nowYM();
  const hidden = new Set(settings.hiddenBills || []);
  const bills = [
    ...BILLS.filter(k => !hidden.has(k)).map(k => ({ key: k, name: k, pricey: PRICEY.has(k) })),
    ...list('bill').sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0)).map(b => ({ key: 'bill:' + b.id, id: b.id, name: b.name, pricey: !!b.pricey, custom: true })),
  ];
  const isPricey = k => PRICEY.has(k) || !!bills.find(b => b.key === k)?.pricey;
  const onces = list('once').sort((a, b) => (a.ym < b.ym ? -1 : a.ym > b.ym ? 1 : 0));
  // money taken out of a saving in a month to pay one-time costs
  const withdrawals = (sid, ym) => onces.filter(o => o.ym === ym).flatMap(o => onceSrcs(o).filter(x => x.type === 'saving' && x.from === sid).map(x => ({ once: o, amt: x.amt })));
  const salaries = list('salary'), loans = list('loan'), savings = list('saving'), cats = list('cat'), tpl = list('grocerytpl').sort((a, b) => (a.ord ?? 1e9) - (b.ord ?? 1e9)), equbs = list('equb');

  // ---------- spending log ----------
  const spends = list('spend').sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.at || 0) - (a.at || 0)));
  const spendByMonth = {};
  spends.forEach(s => (spendByMonth[s.date.slice(0, 7)] ||= []).push(s));
  const actual = ym => { const o = {}; (spendByMonth[ym] || []).forEach(s => { if (s.amount > 0) { const b = s.bucket === 'Groceries' ? 'Asbeza' : s.bucket; o[b] = (o[b] || 0) + s.amount; } }); return o; };
  // Past months where you were actually logging (5+ entries) - only these are trusted for averages
  const loggedMonths = Object.keys(spendByMonth).filter(k => k < now && spendByMonth[k].length >= 5).sort();
  // Only trust a category's real average once it has actually been logged in at least 2 of those months
  const realAvg = bucket => { const ms = loggedMonths.slice(-3); return ms.length >= 2 && ms.filter(k => actual(k)[bucket] > 0).length >= 2 ? sum(ms, k => actual(k)[bucket] || 0) / ms.length : null; };

  // ---------- grocery price trends ----------
  const hist = {};
  keys.forEach(k => (months[k].groceries || []).forEach(g => {
    if (g.unit === 'birr') return;
    const bs = (g.buys || []).filter(b => b.qty > 0 && b.price > 0), q = sum(bs, b => b.qty);
    const p = q > 0 ? sum(bs, b => b.qty * b.price) / q : g.price; // average price really paid, else the planned price
    if (p > 0) (hist[g.name.toLowerCase()] ||= []).push({ i: idx(k), p });
  }));
  const rates = {};
  // Monthly price growth of an item: its own trend (log-linear fit) blended with inflation; more history = more trust.
  const itemRate = name => {
    const key = name.toLowerCase();
    if (key in rates) return rates[key];
    const pts = hist[key] || [];
    let out = r;
    if (pts.length >= 2 && pts.at(-1).i > pts[0].i) {
      const n = pts.length, xm = sum(pts, q => q.i) / n, ym = sum(pts, q => Math.log(q.p)) / n;
      let num = 0, den = 0; pts.forEach(q => { num += (q.i - xm) * (Math.log(q.p) - ym); den += (q.i - xm) ** 2; });
      const b = Math.min(0.06, Math.max(-0.02, num / den)), w = (n - 1) / (n + 2);
      out = w * b + (1 - w) * r;
    }
    return (rates[key] = out);
  };
  const lastPrice = name => hist[name.toLowerCase()]?.at(-1);
  const priceAt = (name, fallback, ym) => {
    const l = lastPrice(name);
    if (!l) return fallback;
    return Math.round(l.p * Math.pow(1 + itemRate(name), Math.max(0, idx(ym) - l.i)) * 100) / 100;
  };

  const norm = x => ({ incomes: [], fixed: {}, savings: {}, cats: {}, sal: {}, got: {}, paid: {}, ...x });
  // A month with nothing saved starts from the latest earlier month. Future months get prices grown by inflation.
  const baseMemo = {};
  const base = ym => {
    if (baseMemo[ym]) return baseMemo[ym];
    if (months[ym]) return (baseMemo[ym] = { m: norm(months[ym]), stored: true });
    const from = keys.filter(k => k < ym).at(-1);
    if (!from) return (baseMemo[ym] = { m: norm({}), stored: false, from: null, grow: 0 });
    const prev = months[from];
    const grow = Math.max(0, idx(ym) - Math.max(idx(from), idx(now)));
    const g = Math.pow(1 + r, grow);
    const fixed = Object.fromEntries(Object.entries(prev.fixed || {}).map(([k, v]) => [k, isPricey(k) ? Math.round(v * g) : v]));
    const groceries = prev.groceries?.map(x => {
      // next month starts from the average price you really paid (if you bought it), grown by its trend for future months
      const bs = (x.buys || []).filter(b => b.qty > 0 && b.price > 0), q = sum(bs, b => b.qty);
      const base0 = x.unit !== 'birr' && q > 0 ? Math.round(sum(bs, b => b.qty * b.price) / q * 100) / 100 : x.price;
      return { ...x, checked: false, sid: undefined, buys: undefined, closed: undefined, price: grow && x.unit !== 'birr' ? Math.round(base0 * Math.pow(1 + itemRate(x.name), grow) * 100) / 100 : base0 };
    });
    const incomes = (prev.incomes || []).filter(i => !i.once); // one-off incomes stay in their month
    return (baseMemo[ym] = { m: norm({ incomes, fixed, groceries }), stored: false, from, grow });
  };

  const active = (s, ym) => ym >= (s.start || '0000-01') && (!s.end || ym <= s.end);
  const income = (ym, m) => {
    const sal = salaries.filter(s => active(s, ym)).map(s => {
      const dates = payDates(s, ym), { amount: per, since } = atMonth(s, ym), usual = per * dates.length;
      // one-time changes this month only (e.g. health insurance -10%, a one-off top-up)
      const adj = (m.adj?.[s.id] || []).map(a => ({ ...a, delta: a.unit === 'pct' ? usual * a.value / 100 : a.value }));
      const amt = m.sal[s.id] ?? usual + sum(adj, a => a.delta);
      return { ...s, dates, per, usual, adj, since, note: since && s.notes?.[since], amt, over: m.sal[s.id] != null, got: !!m.got[s.id] };
    });
    const total = sum(sal, s => s.amt) + sum(m.incomes, i => i.amount);
    return { sal, total };
  };
  // Regular take-home pay: one paycheck per salary, so an Ethiopian pay day landing twice (or not at all) in a month doesn't skew %s
  const netMemo = {};
  const netOf = ym => (netMemo[ym] ??= sum(salaries.filter(s => active(s, ym)), s => atMonth(s, ym).amount) * (1 - TITHE));

  const loanEnd = l => idx(l.start) + l.months; // first month with no payment
  const lastPay = l => loanPlan(l).at(-1) || 0;
  // A paid-off loan hands its last payment on as the same % of take-home pay it used to take.
  const share = l => { const n = netOf(shift(l.start, l.months - 1)); return n > 0 ? lastPay(l) / n : null; };
  // Everything that ends and frees money: loans, equb, short-term savings, costs with an end month.
  // A short-term saving frees only the part that came from left-over money; the parts cut from other savings simply go back to them.
  const enders = [
    ...loans.map(l => ({ id: l.id, name: l.name, what: 'loan', verb: 'paid off', end: loanEnd(l), after: afterList(l), amt: ym => { const sh = share(l); return sh != null ? sh * netOf(ym) : lastPay(l); }, pct: () => share(l) })),
    ...equbs.map(q => ({ id: q.id, name: q.name, what: 'equb', verb: 'ends', end: idx(equbEnd(q)) + 1, after: afterList(q), amt: () => equbMonthly(q) })),
    ...savings.filter(x => x.end).map(x => ({ id: x.id, name: x.name, what: 'saving', verb: 'is done', end: idx(x.end) + 1, after: afterList(x), amt: () => Math.max(0, atMonth(x, x.end).amount - sum(fundList(x), a => a.amt)) })),
    ...cats.filter(c => c.end).map(c => ({ id: c.id, name: c.name, what: 'cost', verb: 'ends', end: idx(c.end) + 1, after: afterList(c), amt: () => atMonth(c, c.end).amount })),
  ];
  const freed = (s, ym, since) => enders.flatMap(e => e.after.filter(a => a.to === s.id && e.end <= idx(ym) && (!since || e.end > idx(since)))
    .map(a => ({ src: e, amt: e.amt(ym) * a.share, part: a.share, pct: e.pct?.() })));
  // Money cut from saving x this month to fund other savings that are running
  const cutsFrom = (x, ym) => savings.filter(s => s.id !== x.id && sOn(s, ym)).flatMap(s => fundList(s).filter(a => a.from === x.id).map(a => ({ by: s, amt: a.amt })));

  const catPlan = (c, ym, m) => {
    const over = m.cats[c.id], ch = atMonth(c, ym);
    if (over != null) return { amt: over, over: true };
    // Future months: if you've been logging, use what you really spend on this (last 3 logged months)
    if (ym > now && !(ch.since && ch.since > now)) { const a = realAvg('cat:' + c.id); if (a != null) return { amt: Math.round(a * Math.pow(1 + r, idx(ym) - idx(now))), real: true, plan: ch.amount }; }
    return { amt: ch.amount };
  };

  // One number for "how much of this was paid/used this month", shared by every screen:
  // everything logged in Spend for it PLUS the amount marked as paid/used in the cost list (they add up).
  // "Paid in full" (no amount saved) tops it up to the plan, so full never double counts.
  const usedIn = (m, ym, key, plan) => { const a = actual(ym)[key] || 0; return a + (m.paid?.[key] ? (m.paidAmt?.[key] ?? Math.max(0, plan - a)) : 0); };

  const viewMemo = {};
  const view = ym => {
    if (viewMemo[ym]) return viewMemo[ym];
    const b = base(ym), m = b.m;
    const inc = income(ym, m);
    const tithe = inc.total * TITHE, net = inc.total - tithe;
    const activeLoans = loans.filter(l => payAt(l, ym) > 0).map(l => ({ ...l, pay: payAt(l, ym) }));
    const eq = equbs.filter(q => equbOn(q, ym)).map(q => ({ ...q, pay: equbMonthly(q) }));
    const eqIn = equbs.filter(q => q.turn === ym).map(q => ({ ...q, pot: equbPot(q) }));
    const eqFree = sum(eqIn.filter(q => !savings.some(s => s.id === q.to)), q => q.pot);
    const sav = savings.map(s => {
      const on = sOn(s, ym), status = on ? 'on' : ym < (s.start || '') ? 'planned' : 'done';
      const { amount, since } = atMonth(s, ym), fr = on ? freed(s, ym, since) : [], cuts = on ? cutsFrom(s, ym) : [];
      const auto = on ? Math.max(0, amount + sum(fr, x => x.amt) - sum(cuts, x => x.amt)) : 0, over = on ? m.savings[s.id] : null;
      return { ...s, kind: skind(s), on, status, base: amount, freed: fr, cuts, auto, amt: over ?? auto, over: over != null };
    });
    const cat = cats.filter(c => !(c.end && ym > c.end)).map(c => ({ ...c, ...catPlan(c, ym, m) })); // ended costs drop out
    const oc = onces.filter(o => o.ym === ym && o.amount > 0);
    const covered = sum(oc, onceCovered); // paid by savings, extra income or other money, not by this month's pay
    const groc = sum(m.groceries || [], gt); // items on the list
    const budget = m.fixed.Asbeza || 0, asb = budget || groc; // planned Asbeza = the budget (or the list if no budget yet)
    const bought = sum(m.groceries || [], g => gStatus(g).spent);
    const rows = [
      ...bills.map(b => [b.name, m.fixed[b.key] || 0, b.key]), ['Asbeza', asb, 'Asbeza'],
      ...activeLoans.map(l => ['Loan: ' + l.name, l.pay]),
      ...eq.map(q => ['Equb: ' + q.name, q.pay]),
      ...sav.map(s => ['Savings: ' + s.name, s.amt]),
      ...cat.map(c => [c.name, c.amt, 'cat:' + c.id]),
      ...oc.map(o => [o.name, o.amount, 'once:' + o.id]),
    ].filter(x => x[1] > 0);
    const spent = sum(rows, x => x[1]);
    const saved = sum(sav, s => s.amt);
    const essentials = spent - saved - sum(oc, o => o.amount); // regular monthly costs (one-time costs don't count)
    const pricey = sum(bills.filter(b => b.pricey), b => m.fixed[b.key]) + asb;
    const k = idx(ym) - idx(now);
    const band = k > 0 ? pricey * VOL * Math.sqrt(k) + sum(cat.filter(c => c.kind === 'sometimes'), c => c.amt * 0.5) * Math.min(1, k / 3) : 0;
    // Monthly costs you can tick as paid (bills, loans, equb, every-month categories)
    const payables = [
      ...bills.filter(b => (m.fixed[b.key] || 0) > 0).map(b => ({ key: b.key, name: b.name, amt: m.fixed[b.key] })),
      ...activeLoans.map(l => ({ key: 'loan:' + l.id, name: l.name, amt: l.pay })),
      ...eq.map(q => ({ key: 'equb:' + q.id, name: q.name, amt: q.pay })),
      ...cat.filter(c => c.kind !== 'sometimes' && c.amt > 0).map(c => ({ key: 'cat:' + c.id, name: c.name, amt: c.amt })),
      ...sav.filter(x => x.amt > 0).map(x => ({ key: 'sav:' + x.id, name: x.name, amt: x.amt, saving: true })),
      ...oc.map(o => ({ key: 'once:' + o.id, name: o.name, amt: o.amount, once: true })),
    ].map(x => { const used = usedIn(m, ym, x.key, x.amt); return { ...x, paid: !!m.paid[x.key], used, paidAmt: m.paid[x.key] ? used : 0 }; });
    return (viewMemo[ym] = { ym, ...b, m, inc, total: inc.total, tithe, net, loans: activeLoans, payables, unpaid: sum(payables.filter(x => !x.paid), x => x.amt), eq, eqIn, eqFree, sav, cat, groc, budget, asb, bought, rows, spent, saved, essentials, oc, covered, left: net - spent + eqFree + covered, band, ahead: k });
  };

  // Asbeza budget status for a month: bought from the list, other asbeza logged in Spend, what's still on the list
  const asbeza = ym => {
    const v = view(ym), items = v.m.groceries || [], st = items.map(g => ({ g, ...gStatus(g) }));
    const fromList = sum(st, x => x.spent), spent = (actual(ym).Asbeza || 0) + sum(st, x => x.unlogged);
    const onList = sum(st, x => x.restCost), left = v.budget - spent;
    return { st, fromList, spent, other: Math.max(0, spent - fromList), onList, budget: v.budget, left, after: left - onList, done: st.filter(x => x.done).length, total: items.length };
  };

  // Things you can log spending against (planned lines that are real spending, not transfers)
  const buckets = ym => {
    const v = view(ym);
    return [
      { key: 'Asbeza', label: 'Asbeza', plan: v.asb },
      ...bills.filter(b => (v.m.fixed[b.key] || 0) > 0 || b.key.startsWith('Transport')).map(b => ({ key: b.key, label: b.name, plan: v.m.fixed[b.key] || 0 })),
      ...v.cat.map(c => ({ key: 'cat:' + c.id, label: c.name, plan: c.amt, kind: c.kind })),
      ...v.oc.map(o => ({ key: 'once:' + o.id, label: o.name, plan: o.amount, once: true })),
      { key: 'other', label: 'Other', plan: 0 },
    ];
  };
  const bucketLabel = key => key === 'Groceries' ? 'Asbeza' : key.startsWith('once:') ? (onces.find(o => 'once:' + o.id === key)?.name || 'One-time cost') : key.startsWith('bill:') ? (bills.find(b => b.key === key)?.name || 'Removed bill') : key === 'other' ? 'Other' : key.startsWith('cat:') ? (cats.find(c => 'cat:' + c.id === key)?.name || 'Removed category') : key;

  // How much of a category was used in a month: what you logged in Spend, or the amount you marked as used/paid
  const catUsed = (c, y) => { const v = view(y); return usedIn(v.m, y, 'cat:' + c.id, v.cat.find(x => x.id === c.id)?.amt || 0); };
  // Leftovers roll into the next month. "Sometimes" categories roll from the start; every-month ones from the first month you track them.
  const potStart = c => {
    const from = c.since || now;
    if (c.kind === 'sometimes') return from;
    for (let i = idx(from); i <= idx(now); i++) { const y = fromIdx(i); if (catUsed(c, y) > 0) return y; }
    return null;
  };
  const catMonth = (c, ym) => {
    const st = potStart(c), plan = view(ym).cat.find(x => x.id === c.id)?.amt || 0, used = catUsed(c, ym);
    let carry = 0;
    if (st && st < ym) for (let i = idx(st); i < idx(ym); i++) { const y = fromIdx(i); carry += (view(y).cat.find(x => x.id === c.id)?.amt || 0) - catUsed(c, y); }
    return { plan, used, carry, avail: carry + plan, left: carry + plan - used, tracking: !!st && st <= ym };
  };
  const pot = (c, ym) => catMonth(c, ym).left;
  const usedOf = (key, ym) => { const v = view(ym), plan = buckets(ym).find(b => b.key === key)?.plan || 0; return usedIn(v.m, ym, key, plan); };
  // Total spent in a month: each bill/category/asbeza line at its "used" amount, plus anything logged elsewhere
  const spentIn = ym => { const a = actual(ym), bs = buckets(ym), keys = new Set(bs.map(b => b.key)); return sum(bs, b => usedOf(b.key, ym)) + sum(Object.keys(a).filter(k => !keys.has(k)), k => a[k]); };

  // Money taken out of a saving this month (logged with "Use money")
  const usesOf = (sid, ym) => (base(ym).m.uses?.[sid] || []);

  // Savings balance at the end of a month: entered balance + monthly deposits + equb payouts + interest
  const balMemo = {};
  const balance = (s, ym) => {
    const key = s.id + ym;
    if (key in balMemo) return balMemo[key];
    if (s.end && s.spend !== false && ym > s.end) return (balMemo[key] = 0); // short-term money is used when it's done (the trip)
    const from = s.balanceAt || now;
    if (ym < from) return (balMemo[key] = s.balance || 0);
    const prev = ym === from ? (s.balance || 0) : balance(s, shift(ym, -1));
    const v = view(ym), amt = v.sav.find(x => x.id === s.id)?.amt || 0, pots = sum(v.eqIn.filter(q => q.to === s.id), q => q.pot);
    const out = sum(withdrawals(s.id, ym), x => x.amt) + sum(usesOf(s.id, ym), x => x.amt);
    return (balMemo[key] = prev * (1 + (s.rate || 0) / 1200) + amt + pots - out);
  };
  const target = s => (skind(s) === 'emergency' ? Math.round((s.emergency || 3) * view(now).essentials / 1000) * 1000 : s.target || 0);
  const goalETA = s => {
    const t = target(s);
    if (!t) return null;
    if ((s.balance || 0) >= t) return 'done';
    for (let i = 0; i < 240; i++) { const ym = shift(now, i); if (s.end && ym > s.end) break; if (balance(s, ym) >= t) return ym; }
    return null;
  };

  const forecast = n => Array.from({ length: n }, (_, i) => {
    const ym = shift(now, i), v = view(ym);
    const bal = sum(savings, s => balance(s, ym));
    return { ...v, bal, real: bal / Math.pow(1 + r, i + 1) };
  });

  // Things that change the picture in the next n months
  const events = n => {
    const end = idx(now) + n, out = [];
    const sname = id => savings.find(x => x.id === id)?.name || 'a saving';
    enders.forEach(e => {
      if (e.end <= idx(now) || e.end > end) return;
      const ym = fromIdx(e.end), a = e.amt(ym), x = e.what === 'saving' && savings.find(v => v.id === e.id);
      const parts = e.after.map(t => `+${f(a * t.share)} to ${sname(t.to)}`), rest = 1 - sum(e.after, t => t.share);
      const back = x ? fundList(x).map(t => `+${f(t.amt)} back to ${sname(t.from)}`) : [];
      const sub = [...back, ...parts, rest > 0.001 && a * rest >= 1 ? `${f(a * rest)}/mo free` : null].filter(Boolean).join(' · ') + (e.pct?.() != null && parts.length ? ` (${(e.pct() * 100).toFixed(1)}% of pay)` : '');
      out.push({ ym, ic: e.what === 'loan' ? 'receipt' : e.what === 'equb' ? 'coins' : e.what === 'saving' ? 'bank' : 'target', text: `${e.name} ${e.verb}`, sub: (x && x.spend !== false ? `${f(balance(x, x.end))} ready to use · ` : '') + (sub || 'monthly money freed') });
    });
    onces.forEach(o => { if (o.ym >= now && idx(o.ym) <= end) { const sn = id => savings.find(x => x.id === id)?.name || 'a saving'; const parts = onceSrcs(o).map(x => `${f(x.amt)} ${x.type === 'saving' ? 'from ' + sn(x.from) : x.type === 'inc' ? 'from ' + (x.label || 'this month\'s income') : x.type === 'income' ? 'from ' + (x.label || 'extra income') : 'from ' + (x.label || 'other money')}`); const rest = Math.max(0, o.amount - sum(onceSrcs(o), x => x.amt)); if (rest > 0) parts.push(`${f(rest)} from left over`); out.push({ ym: o.ym, ic: 'heart', text: o.name, sub: `${f(o.amount)} ETB · ${parts.join(', ')}` }); } });
    equbs.forEach(q => { if (q.turn && q.turn >= now && idx(q.turn) <= end) { const sv = savings.find(x => x.id === q.to); out.push({ ym: q.turn, ic: 'coins', text: `Equb payout: ${q.name}`, sub: `${f(equbPot(q))} ETB${sv ? ' → ' + sv.name : ' to spend or save'}` }); } });
    savings.forEach(x => { if (x.start && x.start > now && idx(x.start) <= end) out.push({ ym: x.start, ic: 'bank', text: `${x.name} starts`, sub: `${f(atMonth(x, x.start).amount)} ETB/mo${fundList(x).length ? ' · cut from ' + fundList(x).map(t => sname(t.from)).join(', ') : ''}` }); });
    savings.forEach(s => { const e = goalETA(s); if (!s.end && e && e !== 'done' && idx(e) <= end) out.push({ ym: e, ic: 'target', text: `${s.name} goal reached`, sub: `${f(target(s))} ETB` }); });
    salaries.forEach(s => Object.entries(s.changes || {}).forEach(([ym, a]) => { if (ym > now && idx(ym) <= end) out.push({ ym, ic: 'wallet', text: `${s.name} changes`, sub: `${f(a)} ETB/mo` }); }));
    return out.sort((a, b) => (a.ym < b.ym ? -1 : 1));
  };

  // Yearly summary (January-December). Months after this one are forecast.
  const year = y => {
    const ms = Array.from({ length: 12 }, (_, i) => `${y}-${p2(i + 1)}`).map(ym => {
      const v = view(ym), a = actual(ym);
      const used = Object.fromEntries([...new Set([...Object.keys(a), ...buckets(ym).map(b => b.key)])].map(k => [k, usedOf(k, ym)]).filter(([, x]) => x > 0));
      return { ym, v, act: used, actTotal: spentIn(ym), future: ym > now, logged: (spendByMonth[ym] || []).length + Object.values(v.m.paid || {}).filter(Boolean).length };
    });
    const by = {};
    ms.forEach(({ v, act, future }) => {
      v.rows.forEach(([name, amt, key]) => { const k = key || name; (by[k] ||= { name: key ? bucketLabel(key) : name, plan: 0, act: 0, track: !!key }).plan += amt; });
      if (!future) Object.entries(act).forEach(([k, amt]) => { (by[k] ||= { name: bucketLabel(k), plan: 0, act: 0, track: true }).act += amt; });
    });
    const startBal = sum(savings, s => balance(s, `${y - 1}-12`)), endBal = sum(savings, s => balance(s, `${y}-12`));
    return {
      ms, by: Object.values(by).map(b => ({ ...b, track: b.track && b.act > 0 })).sort((a, b) => Math.max(b.plan, b.act) - Math.max(a.plan, a.act)),
      income: sum(ms, x => x.v.total), tithe: sum(ms, x => x.v.tithe), planned: sum(ms, x => x.v.spent - x.v.saved), saved: sum(ms, x => x.v.saved),
      loans: sum(ms, x => sum(x.v.loans, l => l.pay)), equb: sum(ms, x => sum(x.v.eq, q => q.pay)),
      actual: sum(ms.filter(x => !x.future), x => x.actTotal), startBal, endBal, futureFrom: ms.findIndex(x => x.future),
    };
  };

  return { list, settings, r, now, view, base, balance, target, goalETA, forecast, events, year, itemRate, priceAt, lastPrice, tpl, loans, savings, salaries, cats, equbs, spends, spendByMonth, actual, buckets, bucketLabel, pot, realAvg, loggedMonths, loanEnd, share, keys, ecLabel, netOf, bills, asbeza, hidden, onces, withdrawals, usesOf, catMonth, usedOf, spentIn };
}
