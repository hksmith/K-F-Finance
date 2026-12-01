// All the money maths: month views, recurring salaries, loan -> savings rollover, and the forecast.
export const FIXED = ['Rent', 'Electricity', 'Water', 'Guard', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)', 'Wifi'];
// Costs that follow market prices (inflation). Rent, Guard and Wifi stay flat until you change them.
export const PRICEY = new Set(['Electricity', 'Water', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)']);
export const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'pack', 'dozen', 'bottle', 'bag', 'birr'];
export const TITHE = 0.1;
// Typical month-to-month wobble of Ethiopian prices (CPI moved 0.4%-2.6% a month in 2026) - used for the "likely range".
const VOL = 0.035;

export const gt = g => (g.unit === 'birr' ? g.price : (g.qty || 1) * g.price);
export const f = n => Math.round(n || 0).toLocaleString();
export const p2 = n => String(n).padStart(2, '0');
export const nowYM = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
export const idx = s => { const [y, m] = s.split('-'); return +y * 12 + +m; };
export const fromIdx = i => `${Math.floor((i - 1) / 12)}-${p2((i - 1) % 12 + 1)}`;
export const shift = (s, d) => fromIdx(idx(s) + d);
export const label = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); };
export const short = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'short', year: '2-digit' }).replace(' ', " '"); };
export const ord = d => d + (d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th');
export const daysIn = ym => { const [y, m] = ym.split('-'); return new Date(+y, +m, 0).getDate(); };
const sum = (a, k = x => x) => a.reduce((s, x) => s + (k(x) || 0), 0);

// The amount of a recurring item (salary, saving, category) in a month: the latest "from this month on" change, else its base amount.
export const atMonth = (o, ym) => {
  const k = Object.keys(o.changes || {}).filter(c => c <= ym).sort().at(-1);
  return k ? { amount: o.changes[k], since: k } : { amount: o.amount || 0, since: null };
};

export function engine(docs) {
  const list = t => Object.entries(docs[t] || {}).map(([id, v]) => ({ id, ...v }));
  const settings = { inflation: 15, ...(docs.setting?.main || {}) };
  const r = Math.pow(1 + settings.inflation / 100, 1 / 12) - 1; // monthly inflation
  const months = docs.month || {};
  const keys = Object.keys(months).sort();
  const now = nowYM();
  const salaries = list('salary'), loans = list('loan'), savings = list('saving'), cats = list('cat'), tpl = list('grocerytpl');

  // Price history of every grocery item, by month
  const hist = {};
  keys.forEach(k => (months[k].groceries || []).forEach(g => { if (g.price > 0 && g.unit !== 'birr') (hist[g.name.toLowerCase()] ||= []).push({ i: idx(k), p: g.price }); }));
  // Monthly price growth of an item: its own trend (log-linear fit) blended with general inflation; more history = more trust in the item's own trend.
  const rates = {};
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
  // Expected price of an item in a month = its last real price, grown by its rate since then
  const priceAt = (name, fallback, ym) => {
    const l = lastPrice(name);
    if (!l) return fallback;
    return Math.round(l.p * Math.pow(1 + itemRate(name), Math.max(0, idx(ym) - l.i)) * 100) / 100;
  };

  const norm = x => ({ incomes: [], fixed: {}, savings: {}, cats: {}, sal: {}, got: {}, ...x });
  // A month with nothing saved starts from the latest earlier month. Months in the future get today's prices grown by inflation.
  const baseMemo = {};
  const base = ym => {
    if (baseMemo[ym]) return baseMemo[ym];
    if (months[ym]) return (baseMemo[ym] = { m: norm(months[ym]), stored: true });
    const from = keys.filter(k => k < ym).at(-1);
    if (!from) return (baseMemo[ym] = { m: norm({}), stored: false, from: null, grow: 0 });
    const prev = months[from];
    const grow = Math.max(0, idx(ym) - Math.max(idx(from), idx(now)));
    const g = Math.pow(1 + r, grow);
    const fixed = Object.fromEntries(Object.entries(prev.fixed || {}).map(([k, v]) => [k, PRICEY.has(k) ? Math.round(v * g) : v]));
    const groceries = prev.groceries?.map(x => ({ ...x, checked: false, price: grow && x.unit !== 'birr' ? Math.round(x.price * Math.pow(1 + itemRate(x.name), grow) * 100) / 100 : x.price }));
    const incomes = (prev.incomes || []).filter(i => !i.once); // one-off incomes stay in their month
    return (baseMemo[ym] = { m: norm({ incomes, fixed, groceries }), stored: false, from, grow });
  };

  const active = (s, ym) => ym >= (s.start || '0000-01') && (!s.end || ym <= s.end);
  const income = (ym, m) => {
    const sal = salaries.filter(s => active(s, ym)).map(s => ({ ...s, amt: m.sal[s.id] ?? atMonth(s, ym).amount, over: m.sal[s.id] != null, got: !!m.got[s.id] }));
    const total = sum(sal, s => s.amt) + sum(m.incomes, i => i.amount);
    return { sal, total };
  };
  const netMemo = {};
  const netOf = ym => (netMemo[ym] ??= income(ym, base(ym).m).total * (1 - TITHE));

  const loanEnd = l => idx(l.start) + l.months; // first month with no payment
  const pay = l => l.total / l.months;
  const loanOn = (l, ym) => idx(ym) >= idx(l.start) && idx(ym) < loanEnd(l);
  // A paid-off loan hands its payment to a savings goal as the same % of take-home pay it used to take.
  const share = l => { const n = netOf(shift(l.start, l.months - 1)); return n > 0 ? pay(l) / n : null; };
  const freed = (s, ym, since) => loans
    .filter(l => l.after === s.id && loanEnd(l) <= idx(ym) && (!since || loanEnd(l) > idx(since)))
    .map(l => { const sh = share(l); return { loan: l, share: sh, amt: sh != null ? sh * netOf(ym) : pay(l) }; });

  const viewMemo = {};
  const view = ym => {
    if (viewMemo[ym]) return viewMemo[ym];
    const b = base(ym), m = b.m;
    const inc = income(ym, m);
    const tithe = inc.total * TITHE, net = inc.total - tithe;
    const activeLoans = loans.filter(l => loanOn(l, ym));
    const sav = savings.map(s => {
      const { amount, since } = atMonth(s, ym), fr = freed(s, ym, since);
      const auto = amount + sum(fr, x => x.amt), over = m.savings[s.id];
      return { ...s, base: amount, freed: fr, auto, amt: over ?? auto, over: over != null };
    });
    const cat = cats.map(c => ({ ...c, amt: m.cats[c.id] ?? atMonth(c, ym).amount, over: m.cats[c.id] != null }));
    const groc = sum(m.groceries || [], gt);
    const rows = [
      ...FIXED.map(k => [k, m.fixed[k] || 0]), ['Groceries', groc],
      ...activeLoans.map(l => ['Loan: ' + l.name, pay(l)]),
      ...sav.map(s => ['Savings: ' + s.name, s.amt]),
      ...cat.map(c => [c.name, c.amt]),
    ].filter(x => x[1] > 0);
    const spent = sum(rows, x => x[1]);
    const saved = sum(sav, s => s.amt);
    const pricey = sum(FIXED.filter(k => PRICEY.has(k)), k => m.fixed[k]) + groc;
    const k = idx(ym) - idx(now);
    const band = k > 0 ? pricey * VOL * Math.sqrt(k) : 0;
    return (viewMemo[ym] = { ym, ...b, m, inc, total: inc.total, tithe, net, loans: activeLoans, sav, cat, groc, rows, spent, saved, left: net - spent, band, ahead: k });
  };

  // Savings balance at the end of a month: entered balance + monthly deposits + interest
  const balMemo = {};
  const balance = (s, ym) => {
    const key = s.id + ym;
    if (key in balMemo) return balMemo[key];
    const from = s.balanceAt || now;
    if (ym < from) return (balMemo[key] = s.balance || 0);
    const prev = ym === from ? (s.balance || 0) : balance(s, shift(ym, -1));
    const amt = view(ym).sav.find(x => x.id === s.id)?.amt || 0;
    return (balMemo[key] = prev * (1 + (s.rate || 0) / 1200) + amt);
  };
  const goalETA = s => {
    if (!s.target) return null;
    if ((s.balance || 0) >= s.target) return 'done';
    for (let i = 0; i < 240; i++) { const ym = shift(now, i); if (balance(s, ym) >= s.target) return ym; }
    return null;
  };

  const forecast = n => Array.from({ length: n }, (_, i) => {
    const ym = shift(now, i), v = view(ym);
    const bal = sum(savings, s => balance(s, ym));
    const real = bal / Math.pow(1 + r, i + 1);
    return { ...v, bal, real };
  });

  // Things that change the picture in the next n months
  const events = n => {
    const end = idx(now) + n, out = [];
    loans.forEach(l => {
      const e = loanEnd(l); if (e <= idx(now) || e > end) return;
      const s = savings.find(x => x.id === l.after), ym = fromIdx(e);
      const fr = s && view(ym).sav.find(x => x.id === s.id)?.freed.find(x => x.loan.id === l.id);
      out.push({ ym, ic: 'receipt', text: `${l.name} paid off`, sub: s ? `+${f(fr?.amt ?? pay(l))} ETB/mo to ${s.name}${fr?.share != null ? ` (${(fr.share * 100).toFixed(1)}% of pay)` : ''}` : `Frees ${f(pay(l))} ETB/mo` });
    });
    savings.forEach(s => { const e = goalETA(s); if (e && e !== 'done' && idx(e) <= end) out.push({ ym: e, ic: 'target', text: `${s.name} goal reached`, sub: `${f(s.target)} ETB` }); });
    salaries.forEach(s => Object.entries(s.changes || {}).forEach(([ym, a]) => { if (ym > now && idx(ym) <= end) out.push({ ym, ic: 'wallet', text: `${s.name} changes`, sub: `${f(a)} ETB/mo` }); }));
    return out.sort((a, b) => (a.ym < b.ym ? -1 : 1));
  };

  return { list, settings, r, now, view, base, balance, goalETA, forecast, events, itemRate, priceAt, lastPrice, tpl, loans, savings, salaries, pay, loanEnd, share, keys };
}
