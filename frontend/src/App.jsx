import { useState } from 'react';
import { useData, uid, API } from './store';

const FIXED = ['Rent', 'Electricity', 'Water', 'Guard', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)', 'Wifi'];
const FI = { Rent: 'home', Electricity: 'bolt', Water: 'drop', Guard: 'shield', Asbeza: 'bag', 'Transport (Kal)': 'bus', 'Transport (Fom)': 'bus', Wifi: 'wifi', Groceries: 'bag' };
const iconFor = k => FI[k] || (k.startsWith('Loan') ? 'receipt' : k.startsWith('Savings') ? 'bank' : 'target');
const UNITS = ['kg', 'g', 'L', 'ml', 'pcs', 'pack', 'dozen', 'bottle', 'bag', 'birr'];
const gt = g => (g.unit === 'birr' ? g.price : (g.qty || 1) * g.price); // item total: qty x price per unit, or a fixed birr amount
const f = n => Math.round(n || 0).toLocaleString();
const nowYM = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const idx = s => { const [y, m] = s.split('-'); return +y * 12 + +m; };
const shift = (s, d) => { const i = idx(s) - 1 + d; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; };
const label = s => { const [y, m] = s.split('-'); return new Date(+y, +m - 1).toLocaleString('en', { month: 'long', year: 'numeric' }); };
// linear-trend forecast of the next value from past prices
const predict = s => {
  const n = s.length; if (!n) return 0; if (n < 2) return s[0];
  const xm = (n - 1) / 2, ym = s.reduce((a, b) => a + b) / n; let num = 0, den = 0;
  s.forEach((y, i) => { num += (i - xm) * (y - ym); den += (i - xm) ** 2; });
  return Math.max(0, ym + (num / den) * (n - xm));
};
const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function enablePush(user) {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return alert('Notifications are blocked in your phone settings.');
    const reg = await navigator.serviceWorker.ready;
    const { key } = await (await fetch(API + '/api/push/key')).json();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    await fetch(API + '/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, sub }) });
    alert('Reminders are on');
  } catch (e) { alert('Could not enable reminders: ' + e.message); }
}

// Icons (24px stroke set)
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  receipt: '<path d="M4 2v20l2-1.5L8 22l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V2l-2 1.5L16 2l-2 1.5L12 2l-2 1.5L8 2 6 3.5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  tasks: '<path d="m9 11 3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  refresh: '<path d="M21 12a9 9 0 0 0-15-6.7L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15 6.7l3-2.7"/><path d="M16 16h5v5"/>',
  bank: '<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
  drop: '<path d="M12 2.7C9 7 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-4-8-7-12.3z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
  bus: '<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M6 18v3M18 18v3"/><circle cx="8" cy="14.5" r="1"/><circle cx="16" cy="14.5" r="1"/>',
  wifi: '<path d="M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  up: '<path d="m18 15-6-6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
};
const I = ({ n, s = 20 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: P[n] }} />;
const Logo = ({ s = 28 }) => <svg width={s} height={s} viewBox="0 80 512 352"><circle cx="205" cy="256" r="88" fill="none" stroke="#3d9bff" strokeWidth="38" /><circle cx="307" cy="256" r="88" fill="none" stroke="#e8f3ff" strokeWidth="38" /></svg>;
const Badge = ({ n }) => <i className="bd"><I n={n} s={18} /></i>;
const Ring = ({ pct, title, sub }) => { const r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct)); return <div className="ring"><svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r={r} className="rt" /><circle cx="38" cy="38" r={r} className="rf" strokeDasharray={`${c * p / 100} ${c}`} transform="rotate(-90 38 38)" /><text x="38" y="43" textAnchor="middle">{Math.round(pct)}%</text></svg><b>{title}</b><small>{sub}</small></div>; };

// Live thousands separators while typing (keeps the cursor in place)
const fmt = s => {
  const raw = s.replace(/[^\d.]/g, ''), k = raw.indexOf('.');
  const i = (k < 0 ? raw : raw.slice(0, k)).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return k < 0 ? i : i + '.' + raw.slice(k + 1).replace(/\./g, '').slice(0, 2);
};
const money = e => {
  const el = e.target, want = el.value.slice(0, el.selectionStart).replace(/,/g, '').length;
  el.value = fmt(el.value);
  let n = 0, p = 0; while (p < el.value.length && n < want) { if (el.value[p] !== ',') n++; p++; }
  el.setSelectionRange(p, p);
};
const parse = s => { const n = parseFloat(s.replace(/,/g, '')); return Number.isNaN(n) ? null : n; };
const Card = ({ title, children }) => <section>{title && <h3>{title}</h3>}{children}</section>;
const Row = ({ ic, children, onDel }) => <div className="it">{ic && <Badge n={ic} />}{children}{onDel && <button className="x" aria-label="Delete" onClick={onDel}><I n="trash" s={18} /></button>}</div>;
const Ck = ({ on, fn }) => <button className={'ck' + (on ? ' on' : '')} aria-label="Done" onClick={fn}>{on && <I n="check" s={14} />}</button>;
const Num = ({ v, on, ph }) => <input className="n" key={v} type="text" inputMode="decimal" placeholder={ph} defaultValue={v == null ? '' : fmt(String(v))} onInput={money} onBlur={e => on(parse(e.target.value))} />;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = n => String(n).padStart(2, '0');
// Calendar field: mode "ym" = pick a month, "dt" = pick a day + time. Stores a hidden value for the form.
function Pick({ name, ph, mode }) {
  const now = new Date(), isM = mode === 'ym';
  const [v, setV] = useState(isM ? nowYM() : '');
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(now.getFullYear());
  const [mo, setMo] = useState(now.getMonth());
  const [h, setH] = useState('09'), [mi, setMi] = useState('00');
  const upd = (hh, mm) => { setH(hh); setMi(mm); if (v) setV(`${v.slice(0, 10)}T${hh}:${mm}`); };
  const step = d => { if (isM) setY(y + d); else { const t = new Date(y, mo + d, 1); setY(t.getFullYear()); setMo(t.getMonth()); } };
  const first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  const text = !v ? ph : isM ? `${ph}: ${label(v)}` : new Date(v).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  return <div className="pk">
    <button type="button" className={'fld' + (v ? '' : ' ph')} onClick={() => setOpen(!open)}><I n="calendar" s={18} /><span>{text}</span></button>
    <input type="hidden" name={name} value={v} readOnly />
    {open && <div className="cal">
      <div className="hd"><button type="button" className="ic" aria-label="Previous" onClick={() => step(-1)}><I n="left" s={18} /></button><b>{isM ? y : `${MON[mo]} ${y}`}</b><button type="button" className="ic" aria-label="Next" onClick={() => step(1)}><I n="right" s={18} /></button></div>
      {isM
        ? <div className="gm">{MON.map((n, i) => { const val = `${y}-${p2(i + 1)}`; return <button type="button" key={n} className={'c' + (v === val ? ' on' : '')} onClick={() => { setV(val); setOpen(false); }}>{n}</button>; })}</div>
        : <>
          <div className="gd">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
            {Array.from({ length: first }, (_, i) => <i key={'b' + i} />)}
            {Array.from({ length: days }, (_, i) => { const val = `${y}-${p2(mo + 1)}-${p2(i + 1)}`; return <button type="button" key={i} className={'c' + (v.slice(0, 10) === val ? ' on' : '')} onClick={() => setV(`${val}T${h}:${mi}`)}>{i + 1}</button>; })}</div>
          <div className="tm"><I n="clock" s={18} />
            <select value={h} onChange={e => upd(e.target.value, mi)}>{Array.from({ length: 24 }, (_, i) => <option key={i}>{p2(i)}</option>)}</select>:
            <select value={mi} onChange={e => upd(h, e.target.value)}>{Array.from({ length: 12 }, (_, i) => <option key={i}>{p2(i * 5)}</option>)}</select>
            <button type="button" className="alt sm" onClick={() => { setV(''); setOpen(false); }}>Clear</button>
            <button type="button" className="sm" onClick={() => setOpen(false)}>Done</button></div>
        </>}
    </div>}
  </div>;
}
// fields: [name, label, type, options]; types: text, number, money, select, checkbox, ym (month calendar), dt (day + time calendar); names starting with "_" are optional
const Form = ({ fields, onAdd }) => {
  const [k, setK] = useState(0);
  return (
    <form key={k} className="add" onSubmit={e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); fields.forEach(([n, , t]) => { if (t === 'money') d[n] = String(d[n]).replace(/,/g, ''); }); onAdd(d); setK(k + 1); }}>
      {fields.map(([n, p, t = 'text', o]) => {
        if (t === 'select') return <select key={n} name={n}>{o.map(x => <option key={x}>{x}</option>)}</select>;
        if (t === 'checkbox') return <label key={n} className="chk"><input type="checkbox" name={n} />{p}</label>;
        if (t === 'ym' || t === 'dt') return <Pick key={n} name={n} ph={p} mode={t} />;
        return <input key={n} name={n} placeholder={p} type={t === 'money' ? 'text' : t} step="any" inputMode={t === 'number' || t === 'money' ? 'decimal' : undefined} onInput={t === 'money' ? money : undefined} required={n[0] !== '_'} />;
      })}
      <button><I n="plus" s={18} />Add</button>
    </form>
  );
};

function Setup({ onDone }) {
  const [name, setName] = useState('');
  return <div className="setup"><Logo s={96} /><h1>K&amp;F Finance</h1><p>Our money, planned together.</p>
    <input placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
    <button disabled={!name} onClick={() => onDone({ name, role: 'Kal' })}>I am the Husband (Kal)</button>
    <button className="alt" disabled={!name} onClick={() => onDone({ name, role: 'Fom' })}>I am the Beloved Wife (Fom)</button></div>;
}

export default function App() {
  const { docs, put, del, pending } = useData();
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('kf_me') || 'null'));
  const [tab, setTab] = useState('home');
  const [ym, setYm] = useState(nowYM());
  const [whoSel, setWhoSel] = useState('mine');
  const [brk, setBrk] = useState(() => localStorage.getItem('kf_brk') !== '0');
  const toggleBrk = () => { localStorage.setItem('kf_brk', brk ? '0' : '1'); setBrk(!brk); };
  if (!me) return <Setup onDone={u => { localStorage.setItem('kf_me', JSON.stringify(u)); setMe(u); }} />;

  // A month with nothing saved yet starts from the latest earlier month (one-off savings/category changes are not carried).
  const stored = docs.month?.[ym];
  const prevKey = Object.keys(docs.month || {}).filter(k => k < ym).sort().at(-1);
  const prev = docs.month?.[prevKey];
  const carried = !stored && !!prev;
  const base = stored || (prev && { incomes: prev.incomes, fixed: prev.fixed, groceries: prev.groceries?.map(g => ({ ...g, checked: false })) });
  const m = { incomes: [], fixed: {}, savings: {}, cats: {}, ...base };
  const setM = p => put('month', ym, { ...m, ...p });
  const list = t => Object.entries(docs[t] || {}).map(([id, v]) => ({ id, ...v }));
  const loans = list('loan').filter(l => idx(ym) >= idx(l.start) && idx(ym) < idx(l.start) + l.months);
  const fld = t => (t === 'saving' ? 'savings' : 'cats');
  const amt = (t, x) => m[fld(t)][x.id] ?? x.amount;
  const total = m.incomes.reduce((a, i) => a + i.amount, 0);
  const tithe = total * 0.1, net = total - tithe;
  const groc = (m.groceries || []).reduce((a, i) => a + gt(i), 0);
  const saved = list('saving').reduce((a, s) => a + amt('saving', s), 0);
  const rows = [
    ...FIXED.map(k => [k, m.fixed[k] || 0]), ['Groceries', groc],
    ...loans.map(l => ['Loan: ' + l.name, l.total / l.months]),
    ...list('saving').map(s => ['Savings: ' + s.name, amt('saving', s)]),
    ...list('cat').map(c => [c.name, amt('cat', c)]),
  ].filter(r => r[1] > 0);
  const spent = rows.reduce((a, r) => a + r[1], 0);
  const pct = v => (net > 0 ? v / net * 100 : 0);

  const past = Object.keys(docs.month || {}).filter(k => k < ym && docs.month[k].groceries?.length).sort();
  const hist = n => past.map(k => docs.month[k].groceries.find(g => g.name.toLowerCase() === n.toLowerCase())?.price).filter(p => p > 0).slice(-6);
  const tpl = list('grocerytpl');
  const forecast = tpl.reduce((a, t) => a + gt({ unit: t.unit, qty: t.qty, price: predict(hist(t.name)) || t.price }), 0);
  const upG = (id, p) => setM({ groceries: m.groceries.map(g => (g.id === id ? { ...g, ...p } : g)) });
  const other = me.role === 'Kal' ? 'Fom' : 'Kal';
  const who = whoSel === 'mine' ? me.role : other;
  const todos = list('todo').filter(t => t.to === who).sort((a, b) => !!a.done - !!b.done || (a.remindAt || 9e15) - (b.remindAt || 9e15));
  const tog = ({ id, ...d }) => put('todo', id, { ...d, done: !d.done });
  const TABS = [['home', 'home', 'Home'], ['income', 'wallet', 'Income'], ['costs', 'receipt', 'Costs'], ['plans', 'target', 'Plans'], ['todo', 'tasks', 'To-do']];

  return <div className="app">
    <header><div className="br"><Logo s={34} />K&amp;F Finance</div>
      <div className="me"><span className="pill"><I n={pending ? 'refresh' : 'check'} s={14} />{pending ? `${pending} waiting` : 'Synced'}</span><i className="av">{me.name[0].toUpperCase()}</i></div></header>
    {tab !== 'todo' && <div className="mo"><button aria-label="Previous month" onClick={() => setYm(shift(ym, -1))}><I n="left" /></button><b>{label(ym)}</b><button aria-label="Next month" onClick={() => setYm(shift(ym, 1))}><I n="right" /></button></div>}
    {carried && tab !== 'todo' && <div className="note"><I n="refresh" s={14} />Carried over from {label(prevKey)}. Edit anything to save it for {label(ym)}.</div>}

    {tab === 'home' && <>
      <div className="hero">
        <small>Left over this month</small>
        <h1 className={net - spent < 0 ? 'neg' : ''}>{f(net - spent)}<em> ETB</em></h1>
        <div className="sub"><span>Available {f(net)} ETB</span><span>10% set aside {f(tithe)} ETB</span></div>
        <div className="acts"><button onClick={() => setTab('income')}><I n="wallet" s={18} />Income</button><button className="alt" onClick={() => setTab('costs')}><I n="receipt" s={18} />Costs</button></div>
      </div>
      <div className="stats"><div><small>Income (ETB)</small><b>{f(total)}</b></div><div><small>Planned (ETB)</small><b>{f(spent)}</b></div><div><small>Saved (ETB)</small><b>{f(saved)}</b></div></div>
      <Card title="Limits"><div className="rings"><Ring pct={pct(spent)} title="Planned" sub={`${f(spent)} / ${f(net)}`} /><Ring pct={pct(saved)} title="Saved" sub={`${f(saved)} / ${f(net)}`} /></div></Card>
      <section><button className="fold" aria-expanded={brk} onClick={toggleBrk}><h3>Where the money goes</h3><I n={brk ? 'up' : 'down'} s={20} /></button>{brk && <div className="foldbody">{[...rows].sort((a, b) => b[1] - a[1]).map(([k, v]) => <div className="it" key={k}><Badge n={iconFor(k)} /><div className="gr"><div className="l"><span>{k}</span><b>{f(v)}</b></div><div className="bar"><i style={{ width: Math.min(100, pct(v)) + '%' }} /></div></div><span className="pc">{pct(v).toFixed(1)}%</span></div>)}</div>}</section>
      <Card title="Groceries forecast">
        <Row ic="trend">{past.length ? <span><b>{f(forecast)} ETB</b><small>Expected this month, from {past.length} past month{past.length > 1 ? 's' : ''}</small></span> : <span><small>Fill in grocery prices for 2 or more months to see a prediction.</small></span>}</Row>
      </Card>
    </>}

    {tab === 'income' && <Card title="Incomes this month">
      {m.incomes.map(i => <Row ic="wallet" key={i.id} onDel={() => setM({ incomes: m.incomes.filter(x => x.id !== i.id) })}><span>{i.source}<small>{i.owner}</small></span><b>{f(i.amount)}</b></Row>)}
      <Form fields={[['source', 'Source'], ['owner', '', 'select', ['Kal', 'Fom']], ['amount', 'Amount', 'money']]}
        onAdd={d => setM({ incomes: [...m.incomes, { id: uid(), source: d.source, owner: d.owner, amount: +d.amount }] })} />
    </Card>}

    {tab === 'costs' && <>
      <Card title="Fixed costs">{FIXED.map(k => <Row ic={FI[k]} key={k}><span>{k}</span><Num v={m.fixed[k]} on={v => setM({ fixed: { ...m.fixed, [k]: v || 0 } })} /></Row>)}</Card>
      <Card title={`Monthly groceries · ${f(groc)} ETB`}>
        {!m.groceries && <button className="wide" onClick={() => setM({ groceries: tpl.map(t => ({ id: uid(), name: t.name, qty: t.qty || 1, unit: t.unit || 'pcs', price: hist(t.name).at(-1) ?? t.price, tpl: t.id, checked: false })) })}><I n="refresh" s={18} />Load usual items</button>}
        {(m.groceries || []).map(g => <div key={g.id}>
          <Row onDel={() => { setM({ groceries: m.groceries.filter(x => x.id !== g.id) }); if (g.tpl && confirm('Also remove from usual items?')) del('grocerytpl', g.tpl); }}>
            <Ck on={g.checked} fn={() => upG(g.id, { checked: !g.checked })} />
            <span className={g.checked ? 'done' : ''}>{g.name}<small>{g.unit === 'birr' ? 'Fixed amount' : `${g.qty || 1} ${g.unit || 'pcs'} × ${f(g.price)} ETB`}</small></span>
            <b>{f(gt(g))}</b></Row>
          <div className="gq">
            {g.unit !== 'birr' && <Num v={g.qty ?? 1} ph="Qty" on={v => upG(g.id, { qty: v || 1 })} />}
            <select value={g.unit || 'pcs'} onChange={e => upG(g.id, { unit: e.target.value })}>{UNITS.map(u => <option key={u}>{u}</option>)}</select>
            <Num v={g.price} ph={g.unit === 'birr' ? 'Amount (ETB)' : 'Price per unit'} on={v => upG(g.id, { price: v || 0 })} />
          </div></div>)}
        <Form fields={[['name', 'Item'], ['_qty', 'Qty', 'number'], ['unit', '', 'select', UNITS], ['price', 'Price per unit (ETB)', 'money'], ['_usual', 'Usual (every month)', 'checkbox']]}
          onAdd={d => { let t; const it = { name: d.name, qty: +d._qty || 1, unit: d.unit, price: +d.price }; if (d._usual) { t = uid(); put('grocerytpl', t, it); } setM({ groceries: [...(m.groceries || []), { id: uid(), ...it, tpl: t, checked: false }] }); }} />
      </Card>
      <Card title="Loans">
        {list('loan').map(l => { const k = idx(ym) - idx(l.start) + 1, on = k >= 1 && k <= l.months, fin = k > l.months, mp = l.total / l.months;
          return <div key={l.id}><Row ic="receipt" onDel={() => del('loan', l.id)}><span className={fin ? 'done' : ''}>{l.name}<small>{on ? `Month ${k} of ${l.months} · ${f(l.total - mp * k)} left` : fin ? 'Finished' : `Starts ${label(l.start)}`} · total {f(l.total)}</small></span><b>{f(mp)}</b></Row>{on && <div className="bar lbar"><i style={{ width: k / l.months * 100 + '%' }} /></div>}</div>; })}
        <Form fields={[['name', 'Loan name'], ['total', 'Total amount', 'money'], ['months', 'Months to pay', 'number'], ['start', 'First payment month', 'ym']]}
          onAdd={d => put('loan', uid(), { name: d.name, total: +d.total, months: +d.months, start: d.start })} />
      </Card>
    </>}

    {tab === 'plans' && [['saving', 'Savings', 'bank', 'Bank / where it goes'], ['cat', 'Categories (family, etc.)', 'target', 'Note']].map(([t, title, ic, ph]) =>
      <Card key={t} title={title}>
        {list(t).map(x => <Row ic={ic} key={x.id} onDel={() => del(t, x.id)}><span>{x.name}<small>{x.note}{m[fld(t)][x.id] != null ? ' · changed this month' : ''}</small></span>
          <Num v={amt(t, x)} on={v => setM({ [fld(t)]: { ...m[fld(t)], [x.id]: v || 0 } })} /></Row>)}
        <Form fields={[['name', 'Name'], ['_note', ph], ['amount', 'Usual monthly amount', 'money']]}
          onAdd={d => put(t, uid(), { name: d.name, note: d._note, amount: +d.amount })} />
      </Card>)}

    {tab === 'todo' && <Card title="Daily checklist">
      <div className="seg"><button className={whoSel === 'mine' ? 'on' : ''} onClick={() => setWhoSel('mine')}>My list</button><button className={whoSel === 'other' ? 'on' : ''} onClick={() => setWhoSel('other')}>{other}'s list</button></div>
      <button className="wide alt" onClick={() => enablePush(me.role)}><I n="bell" s={18} />Turn on reminders on this phone</button>
      {todos.map(t => <Row key={t.id} onDel={() => del('todo', t.id)}>
        <Ck on={!!t.done} fn={() => tog(t)} />
        <span className={t.done ? 'done' : ''}>{t.text}<span>{t.by !== t.to && <em className="chip">from {t.by}</em>}{t.remindAt && <em className="chip"><I n="clock" s={12} />{new Date(t.remindAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</em>}</span></span></Row>)}
      <Form fields={[['text', whoSel === 'mine' ? 'What to do?' : `Add a task for ${other}`], ['_at', 'Remind at', 'dt']]}
        onAdd={d => put('todo', uid(), { text: d.text, by: me.role, to: who, remindAt: d._at ? new Date(d._at).getTime() : null, done: false })} />
    </Card>}

    <nav>{TABS.map(([k, ic, n]) => <button key={k} aria-label={n} className={(tab === k ? 'on ' : '') + (k === 'costs' ? 'fab' : '')} onClick={() => setTab(k)}><I n={ic} s={k === 'costs' ? 26 : 22} />{k !== 'costs' && n}</button>)}</nav>
  </div>;
}
