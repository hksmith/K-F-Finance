import { useState } from 'react';
import { useData, uid, API } from './store';

const FIXED = ['Rent', 'Electricity', 'Water', 'Guard', 'Asbeza', 'Transport (Kal)', 'Transport (Fom)', 'Wifi'];
const f = n => Math.round(n || 0).toLocaleString();
const nowYM = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const idx = s => { const [y, m] = s.split('-'); return +y * 12 + +m; };
const shift = (s, d) => { const i = idx(s) - 1 + d; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; };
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
    alert('Reminders are on ✓');
  } catch (e) { alert('Could not enable reminders: ' + e.message); }
}

const Card = ({ title, children }) => <section>{title && <h3>{title}</h3>}{children}</section>;
const L = ({ k, v, b, neg }) => <div className={'l' + (b ? ' b' : '') + (neg ? ' neg' : '')}><span>{k}</span><span>{v}</span></div>;
const Row = ({ children, onDel }) => <div className="row">{children}{onDel && <button className="x" onClick={onDel}>✕</button>}</div>;
const Num = ({ v, on, ph }) => <input className="n" key={v} type="number" inputMode="decimal" step="any" placeholder={ph} defaultValue={v ?? ''} onBlur={e => on(e.target.value === '' ? null : +e.target.value)} />;
// fields: [name, label, type, options]; names starting with "_" are optional
const Form = ({ fields, onAdd }) => (
  <form className="add" onSubmit={e => { e.preventDefault(); onAdd(Object.fromEntries(new FormData(e.target))); e.target.reset(); }}>
    {fields.map(([n, p, t = 'text', o]) => {
      if (t === 'select') return <select key={n} name={n}>{o.map(x => <option key={x}>{x}</option>)}</select>;
      if (t === 'checkbox') return <label key={n}><input type="checkbox" name={n} /> {p}</label>;
      const i = <input name={n} placeholder={p} type={t} step="any" inputMode={t === 'number' ? 'decimal' : undefined} required={n[0] !== '_'} />;
      return t === 'month' || t === 'datetime-local' ? <label key={n} className="lb">{p}{i}</label> : <span key={n} style={{ display: 'contents' }}>{i}</span>;
    })}
    <button>Add</button>
  </form>
);

function Setup({ onDone }) {
  const [name, setName] = useState('');
  return <div className="setup"><h1>K&amp;F Finance</h1>
    <input placeholder="Your name" value={name} onChange={e => setName(e.target.value)} />
    <p>I am the…</p>
    <button disabled={!name} onClick={() => onDone({ name, role: 'Kal' })}>Husband (Kal)</button>
    <button disabled={!name} onClick={() => onDone({ name, role: 'Fom' })}>Beloved Wife (Fom)</button></div>;
}

export default function App() {
  const { docs, put, del, pending } = useData();
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('kf_me') || 'null'));
  const [tab, setTab] = useState('home');
  const [ym, setYm] = useState(nowYM());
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
  const groc = (m.groceries || []).reduce((a, i) => a + i.price, 0);
  const rows = [
    ...FIXED.map(k => [k, m.fixed[k] || 0]), ['Groceries', groc],
    ...loans.map(l => ['Loan: ' + l.name, l.total / l.months]),
    ...list('saving').map(s => ['Savings: ' + s.name, amt('saving', s)]),
    ...list('cat').map(c => [c.name, amt('cat', c)]),
  ].filter(r => r[1] > 0);
  const spent = rows.reduce((a, r) => a + r[1], 0);

  const past = Object.keys(docs.month || {}).filter(k => k < ym && docs.month[k].groceries?.length).sort();
  const hist = n => past.map(k => docs.month[k].groceries.find(g => g.name.toLowerCase() === n.toLowerCase())?.price).filter(p => p > 0).slice(-6);
  const tpl = list('grocerytpl');
  const forecast = tpl.reduce((a, t) => a + (predict(hist(t.name)) || t.price), 0);
  const upG = (id, p) => setM({ groceries: m.groceries.map(g => (g.id === id ? { ...g, ...p } : g)) });
  const other = me.role === 'Kal' ? 'Fom' : 'Kal';
  const todos = list('todo').filter(t => t.to === me.role || t.by === me.role).sort((a, b) => !!a.done - !!b.done || (a.remindAt || 9e15) - (b.remindAt || 9e15));
  const tog = ({ id, ...d }) => put('todo', id, { ...d, done: !d.done });
  const TABS = [['home', '🏠', 'Home'], ['income', '💰', 'Income'], ['costs', '🧾', 'Costs'], ['plans', '🎯', 'Plans'], ['todo', '✅', 'To-do']];

  return <div className="app">
    <header><b>K&amp;F Finance</b><span>{me.name} · {pending ? `⏳ ${pending} to sync` : '✓ synced'}</span></header>
    {tab !== 'todo' && <div className="mo"><button onClick={() => setYm(shift(ym, -1))}>‹</button><b>{ym}</b><button onClick={() => setYm(shift(ym, 1))}>›</button></div>}

    {carried && tab !== 'todo' && <small>Carried over from {prevKey}. Change anything and it is saved for {ym}.</small>}

    {tab === 'home' && <>
      <Card>
        <L k="Total income" v={f(total)} /><L k="10% set aside" v={'− ' + f(tithe)} />
        <L k="Available to plan" v={f(net)} b /><L k="Planned expenses" v={f(spent)} />
        <L k="Left over" v={f(net - spent)} b neg={net - spent < 0} />
      </Card>
      <Card title="Where the money goes (% of available)">
        {[...rows].sort((a, b) => b[1] - a[1]).map(([k, v]) => { const p = net > 0 ? v / net * 100 : 0; return <div key={k}><L k={k} v={`${f(v)} · ${p.toFixed(1)}%`} /><div className="bar"><i style={{ width: Math.min(100, p) + '%' }} /></div></div>; })}
      </Card>
      <Card title="Groceries forecast">
        {past.length ? <L k={`Expected this month (from ${past.length} past)`} v={f(forecast)} b /> : <small>Fill in grocery prices for 2+ months to see a prediction.</small>}
      </Card>
    </>}

    {tab === 'income' && <Card title="Incomes this month">
      {m.incomes.map(i => <Row key={i.id} onDel={() => setM({ incomes: m.incomes.filter(x => x.id !== i.id) })}><span>{i.source}<small>{i.owner}</small></span><b>{f(i.amount)}</b></Row>)}
      <Form fields={[['source', 'Source'], ['owner', '', 'select', ['Kal', 'Fom']], ['amount', 'Amount', 'number']]}
        onAdd={d => setM({ incomes: [...m.incomes, { id: uid(), source: d.source, owner: d.owner, amount: +d.amount }] })} />
    </Card>}

    {tab === 'costs' && <>
      <Card title="Fixed costs">{FIXED.map(k => <Row key={k}><span>{k}</span><Num v={m.fixed[k]} on={v => setM({ fixed: { ...m.fixed, [k]: v || 0 } })} /></Row>)}</Card>
      <Card title={`Monthly groceries · ${f(groc)}`}>
        {!m.groceries && <button onClick={() => setM({ groceries: tpl.map(t => ({ id: uid(), name: t.name, price: hist(t.name).at(-1) ?? t.price, tpl: t.id, checked: false })) })}>Load usual items</button>}
        {(m.groceries || []).map(g => <Row key={g.id} onDel={() => { setM({ groceries: m.groceries.filter(x => x.id !== g.id) }); if (g.tpl && confirm('Also remove from usual items?')) del('grocerytpl', g.tpl); }}>
          <input type="checkbox" checked={g.checked} onChange={() => upG(g.id, { checked: !g.checked })} />
          <span className={g.checked ? 'done' : ''}>{g.name}</span><Num v={g.price} on={v => upG(g.id, { price: v || 0 })} /></Row>)}
        <Form fields={[['name', 'Item'], ['price', 'Price', 'number'], ['_usual', 'Usual (every month)', 'checkbox']]}
          onAdd={d => { let t; if (d._usual) { t = uid(); put('grocerytpl', t, { name: d.name, price: +d.price }); } setM({ groceries: [...(m.groceries || []), { id: uid(), name: d.name, price: +d.price, tpl: t, checked: false }] }); }} />
      </Card>
      <Card title="Loans">
        {list('loan').map(l => { const k = idx(ym) - idx(l.start) + 1, on = k >= 1 && k <= l.months;
          return <Row key={l.id} onDel={() => del('loan', l.id)}><span className={on ? '' : 'done'}>{l.name}<small>{on ? `month ${k}/${l.months}` : `${l.months} months from ${l.start}`} · total {f(l.total)}</small></span><b>{f(l.total / l.months)}</b></Row>; })}
        <Form fields={[['name', 'Loan name'], ['total', 'Total amount', 'number'], ['months', 'Months to pay', 'number'], ['start', 'First payment month', 'month']]}
          onAdd={d => put('loan', uid(), { name: d.name, total: +d.total, months: +d.months, start: d.start })} />
      </Card>
    </>}

    {tab === 'plans' && [['saving', 'Savings', 'Bank / where it goes'], ['cat', 'Categories (family, etc.)', 'Note']].map(([t, title, ph]) =>
      <Card key={t} title={title}>
        {list(t).map(x => <Row key={x.id} onDel={() => del(t, x.id)}><span>{x.name}<small>{x.note}{m[fld(t)][x.id] != null ? ' · changed this month' : ''}</small></span>
          <Num v={amt(t, x)} on={v => setM({ [fld(t)]: { ...m[fld(t)], [x.id]: v || 0 } })} /></Row>)}
        <Form fields={[['name', 'Name'], ['_note', ph], ['amount', 'Usual monthly amount', 'number']]}
          onAdd={d => put(t, uid(), { name: d.name, note: d._note, amount: +d.amount })} />
      </Card>)}

    {tab === 'todo' && <Card title={`Daily checklist · ${me.role}`}>
      <button onClick={() => enablePush(me.role)}>🔔 Turn on reminders on this phone</button>
      {todos.map(t => <Row key={t.id} onDel={() => del('todo', t.id)}>
        <input type="checkbox" checked={!!t.done} onChange={() => tog(t)} />
        <span className={t.done ? 'done' : ''}>{t.text}<small>{t.by !== t.to ? `${t.by} → ${t.to}` : ''}{t.remindAt ? ' ⏰ ' + new Date(t.remindAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : ''}</small></span></Row>)}
      <Form fields={[['text', 'What to do?'], ['to', '', 'select', [me.role, other]], ['_at', 'Remind me at', 'datetime-local']]}
        onAdd={d => put('todo', uid(), { text: d.text, by: me.role, to: d.to, remindAt: d._at ? new Date(d._at).getTime() : null, done: false })} />
    </Card>}

    <nav>{TABS.map(([k, i, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{i}<br />{n}</button>)}</nav>
  </div>;
}
