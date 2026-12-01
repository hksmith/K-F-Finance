import { useState, useMemo } from 'react';
import { useData, uid, API } from './store';
import { engine, FIXED, UNITS, PRICEY, gt, f, nowYM, idx, shift, label, short, ord, daysIn, atMonth } from './calc';
import { I, Logo, Badge, Card, Row, Ck, Empty, Field, Text, Money, Amount, Select, Seg, Chips, Toggle, DayGrid, MonthPick, DateTime, Sheet, Ring, BalanceChart, useToast } from './ui';

const FI = { Rent: 'home', Electricity: 'bolt', Water: 'drop', Guard: 'shield', Asbeza: 'bag', 'Transport (Kal)': 'bus', 'Transport (Fom)': 'bus', Wifi: 'wifi', Groceries: 'bag' };
const iconFor = k => FI[k] || (k.startsWith('Loan') ? 'receipt' : k.startsWith('Savings') ? 'bank' : 'target');
const pc = (a, b) => (b > 0 ? a / b * 100 : 0);

const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function enablePush(user, toast) {
  try {
    if ((await Notification.requestPermission()) !== 'granted') return toast('Notifications are blocked in your phone settings');
    const reg = await navigator.serviceWorker.ready;
    const { key } = await (await fetch(API + '/api/push/key')).json();
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    await fetch(API + '/api/push/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user, sub }) });
    toast('Reminders are on');
  } catch (e) { toast('Could not enable reminders: ' + e.message); }
}

function Setup({ onDone }) {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Kal');
  return <div className="setup">
    <Logo s={88} /><h1>K&amp;F Finance</h1><p>Our money, planned together.</p>
    <div className="setupcard">
      <Field label="Your name"><Text value={name} onChange={setName} placeholder="e.g. Kaleab" icon="user" autoFocus /></Field>
      <Field label="I am"><Seg value={role} onChange={setRole} options={[['Kal', 'The Husband (Kal)'], ['Fom', 'The Wife (Fom)']]} /></Field>
      <button className="wide" disabled={!name.trim()} onClick={() => onDone({ name: name.trim(), role })}>Get started<I n="arrow" s={18} /></button>
    </div>
  </div>;
}

export default function App() {
  const { docs, put, del, pending } = useData();
  const [me, setMe] = useState(() => JSON.parse(localStorage.getItem('kf_me') || 'null'));
  const [tab, setTab] = useState('home');
  const [ym, setYm] = useState(nowYM());
  const [whoSel, setWhoSel] = useState('mine');
  const [planSeg, setPlanSeg] = useState('goals');
  const [brk, setBrk] = useState(() => localStorage.getItem('kf_brk') !== '0');
  const [sheet, setSheet] = useState(null); // { kind, item }
  const [toastEl, toast] = useToast();
  const E = useMemo(() => engine(docs), [docs]);
  if (!me) return <Setup onDone={u => { localStorage.setItem('kf_me', JSON.stringify(u)); setMe(u); }} />;

  const V = E.view(ym), m = V.m;
  const setM = p => put('month', ym, { ...m, ...p });
  const open = (kind, item) => setSheet({ kind, item });
  const close = () => setSheet(null);
  const now = E.now, isNow = ym === now;
  const other = me.role === 'Kal' ? 'Fom' : 'Kal';
  const who = whoSel === 'mine' ? me.role : other;
  const todos = E.list('todo').filter(t => t.to === who).sort((a, b) => !!a.done - !!b.done || (a.remindAt || 9e15) - (b.remindAt || 9e15));
  const TABS = [['home', 'home', 'Home'], ['income', 'wallet', 'Income'], ['costs', 'receipt', 'Costs'], ['plans', 'target', 'Plans'], ['todo', 'tasks', 'To-do']];
  const ctx = { E, V, m, ym, setM, put, del, close, toast, me, other };

  // Pay days for the viewed month
  const today = new Date().getDate(), dim = daysIn(ym);
  const paydays = V.inc.sal.filter(s => s.payDay).map(s => ({ ...s, day: Math.min(s.payDay, dim) })).sort((a, b) => a.day - b.day);
  const nextPay = isNow && paydays.find(s => !s.got && s.day >= today);

  const fc = E.forecast(planSeg === 'f24' ? 24 : 12);
  const ev = E.events(24);

  // Plain-language hints for this month
  const tips = [];
  if (V.net > 0) {
    const sr = pc(V.saved, V.net);
    if (V.left < 0) tips.push(['bad', `You've planned ${f(-V.left)} ETB more than you have. Trim a category or move a saving date.`]);
    if (E.savings.length && sr < 20) tips.push(['warn', `You're saving ${sr.toFixed(0)}% of take-home pay. Many planners aim for 20% (${f(V.net * 0.2)} ETB).`]);
    if (V.left > V.net * 0.1) tips.push(['ok', `${f(V.left)} ETB has no job yet. Give it one: a goal, or the emergency fund.`]);
    const lp = V.loans.reduce((a, l) => a + E.pay(l), 0);
    if (pc(lp, V.net) > 30) tips.push(['warn', `Loans take ${pc(lp, V.net).toFixed(0)}% of take-home pay. Avoid new loans until one finishes.`]);
  }

  return <div className="app">
    <header>
      <div className="br"><Logo s={32} /><span>K&amp;F Finance<small>Hi, {me.name}</small></span></div>
      <div className="me"><span className={'pill' + (pending ? ' wait' : '')}><I n={pending ? 'refresh' : 'check'} s={14} />{pending ? `${pending} waiting` : 'Synced'}</span>
        <button className="av" aria-label="Settings" onClick={() => open('settings')}>{me.name[0].toUpperCase()}</button></div>
    </header>

    {tab !== 'todo' && !(tab === 'plans' && planSeg !== 'goals') && <div className="mo">
      <button aria-label="Previous month" onClick={() => setYm(shift(ym, -1))}><I n="left" /></button>
      <div className="mol"><b>{label(ym)}</b>{V.ahead > 0 && !V.stored ? <em className="tag fc">Forecast</em> : !isNow ? <button className="tag" onClick={() => setYm(now)}>Back to today</button> : <em className="tag now">This month</em>}</div>
      <button aria-label="Next month" onClick={() => setYm(shift(ym, 1))}><I n="right" /></button>
    </div>}
    {!V.stored && V.from && tab !== 'todo' && tab !== 'plans' && <div className="note"><I n="refresh" s={14} />{V.grow > 0 ? `Estimated from ${label(V.from)} with prices up ~${((Math.pow(1 + E.r, V.grow) - 1) * 100).toFixed(1)}%.` : `Carried over from ${label(V.from)}.`} Edit anything to save it for {label(ym)}.</div>}

    {tab === 'home' && <>
      <div className="hero">
        <div className="herotop"><small>Left over in {label(ym).split(' ')[0]}</small>{V.band > 0 && <em className="tag fc">±{f(V.band)}</em>}</div>
        <h1 className={V.left < 0 ? 'neg' : ''}>{f(V.left)}<em> ETB</em></h1>
        {V.band > 0 && <div className="range">Likely between <b>{f(V.left - V.band)}</b> and <b>{f(V.left + V.band)}</b> ETB, prices can move.</div>}
        <div className="sub"><span><i className="dotc a" />Take-home {f(V.net)}</span><span><i className="dotc m" />10% set aside {f(V.tithe)}</span></div>
        <div className="meter" aria-hidden="true"><i style={{ width: Math.min(100, pc(V.spent - V.saved, V.net)) + '%' }} /><i className="s" style={{ width: Math.min(100, pc(V.saved, V.net)) + '%' }} /></div>
        <div className="legend"><span><i className="dotc a" />Costs {f(V.spent - V.saved)}</span><span><i className="dotc g" />Savings {f(V.saved)}</span><span><i className="dotc m" />Free {f(Math.max(0, V.left))}</span></div>
      </div>

      {nextPay && <button className="nextpay" onClick={() => setTab('income')}><Badge n="calendar" /><span><small>Next money in</small><b>{nextPay.name} · {nextPay.owner}</b></span><span className="r"><b>{f(nextPay.amt)}</b><small>{nextPay.day === today ? 'today' : `in ${nextPay.day - today} day${nextPay.day - today > 1 ? 's' : ''} · ${ord(nextPay.day)}`}</small></span></button>}

      <div className="stats">
        <div><small>Income</small><b>{f(V.total)}</b></div>
        <div><small>Planned</small><b>{f(V.spent)}</b></div>
        <div><small>Saving</small><b className="g">{f(V.saved)}</b></div>
      </div>

      {tips.length > 0 && <Card title="Worth a look">{tips.map(([t, s], i) => <div key={i} className={'tipr ' + t}><I n={t === 'ok' ? 'spark' : t === 'bad' ? 'x' : 'trend'} s={16} /><span>{s}</span></div>)}</Card>}

      <Card title="Savings, next 12 months" action={<button className="lnk" onClick={() => { setTab('plans'); setPlanSeg('f12'); }}>Full forecast<I n="right" s={16} /></button>}>
        {E.savings.length ? <>
          <BalanceChart data={fc.slice(0, 12)} events={ev} />
          {ev.filter(e => idx(e.ym) < idx(now) + 12).slice(0, 3).map(e => <div className="evr" key={e.ym + e.text}><Badge n={e.ic} tone="g" /><span>{e.text}<small>{e.sub}</small></span><em className="tag">{short(e.ym)}</em></div>)}
        </> : <Empty ic="bank">Add a savings goal in Plans to see how your savings grow, month by month.</Empty>}
      </Card>

      <Card title="Limits"><div className="rings"><Ring pct={pc(V.spent, V.net)} title="Planned" sub={`${f(V.spent)} of ${f(V.net)}`} tone={V.left < 0 ? 'bad' : ''} /><Ring pct={pc(V.saved, V.net)} title="Saved" sub={`${f(V.saved)} of ${f(V.net)}`} tone="g" /></div></Card>

      <section><button className="fold" aria-expanded={brk} onClick={() => { localStorage.setItem('kf_brk', brk ? '0' : '1'); setBrk(!brk); }}><h3>Where the money goes</h3><I n={brk ? 'up' : 'down'} s={20} /></button>
        {brk && <div className="foldbody">{V.rows.length ? [...V.rows].sort((a, b) => b[1] - a[1]).map(([k, v]) => <div className="it" key={k}><Badge n={iconFor(k)} tone={k.startsWith('Savings') ? 'g' : ''} /><div className="gr"><div className="l"><span>{k}</span><b>{f(v)}</b></div><div className="bar"><i className={k.startsWith('Savings') ? 'g' : ''} style={{ width: Math.min(100, pc(v, V.net)) + '%' }} /></div></div><span className="pc">{pc(v, V.net).toFixed(1)}%</span></div>) : <Empty ic="receipt">Nothing planned yet. Add costs to see the split.</Empty>}</div>}
      </section>

      <GroceryForecast E={E} V={V} ym={ym} />
    </>}

    {tab === 'income' && <>
      <Card title="Salaries" action={<button className="lnk" onClick={() => open('income', { salary: true })}><I n="plus" s={16} />Add</button>}>
        {paydays.length > 0 && <div className="tl" aria-label="Pay days this month">
          <div className="tlbar">{isNow && <i className="today" style={{ left: `${(today - 0.5) / dim * 100}%` }}><em>Today</em></i>}
            {paydays.map(s => <b key={s.id} className={s.got ? 'got' : ''} style={{ left: `${(s.day - 0.5) / dim * 100}%` }} title={s.name}>{s.owner[0]}</b>)}</div>
          <div className="tlx"><span>1</span><span>{Math.round(dim / 2)}</span><span>{dim}</span></div>
        </div>}
        {V.inc.sal.map(s => <Row key={s.id} ic="repeat" onClick={() => open('income', { salaryId: s.id })}
          right={<span className="r"><b>{f(s.amt)}</b>{s.over && <small>this month</small>}</span>}>
          <span className="tx">{s.name}<span className="chips2"><em className="chip">{s.owner}</em>{s.payDay && <em className="chip"><I n="calendar" s={12} />{ord(s.payDay)}</em>}
            {(isNow || ym < now) && s.payDay && <em className={'chip ' + (s.got ? 'ok' : '')} role="button" onClick={e => { e.stopPropagation(); setM({ got: { ...m.got, [s.id]: !s.got } }); }}>{s.got ? <><I n="check" s={12} />Received</> : 'Mark received'}</em>}</span></span>
        </Row>)}
        {!V.inc.sal.length && <Empty ic="repeat">Add your salaries once. They repeat every month on their pay day.</Empty>}
      </Card>
      <Card title="Other income this month" action={<button className="lnk" onClick={() => open('income', { salary: false })}><I n="plus" s={16} />Add</button>}>
        {m.incomes.map(i => <Row key={i.id} ic="wallet" onClick={() => open('income', { incomeId: i.id })} right={<b>{f(i.amount)}</b>}>
          <span className="tx">{i.source}<span className="chips2"><em className="chip">{i.owner}</em>{!i.once && <em className="chip warn">Repeats (old entry) · tap to make it a salary</em>}</span></span></Row>)}
        {!m.incomes.length && <Empty ic="wallet">Bonuses, gifts, side jobs. These count for this month only.</Empty>}
      </Card>
      <div className="totbar"><span>Total income</span><b>{f(V.total)} ETB</b></div>
    </>}

    {tab === 'costs' && <>
      <Card title="Fixed costs" action={<span className="muted">{f(FIXED.reduce((a, k) => a + (m.fixed[k] || 0), 0))} ETB</span>}>
        {FIXED.map(k => <Row ic={FI[k]} key={k} right={<Amount v={m.fixed[k]} on={v => setM({ fixed: { ...m.fixed, [k]: v } })} />}><span className="tx">{k}{PRICEY.has(k) && <small>Follows prices</small>}</span></Row>)}
      </Card>
      <Card title="Groceries" action={<span className="muted">{f(V.groc)} ETB</span>}>
        {!m.groceries && E.tpl.length > 0 && <button className="wide alt" onClick={() => setM({ groceries: E.tpl.map(t => ({ id: uid(), name: t.name, qty: t.qty || 1, unit: t.unit || 'pcs', price: E.priceAt(t.name, t.price, ym), tpl: t.id, checked: false })) })}><I n="refresh" s={18} />Load usual items ({E.tpl.length})</button>}
        {(m.groceries || []).map(g => <Row key={g.id} onClick={() => open('grocery', g)} right={<b>{f(gt(g))}</b>}>
          <Ck on={g.checked} fn={() => setM({ groceries: m.groceries.map(x => (x.id === g.id ? { ...x, checked: !x.checked } : x)) })} label="Bought" />
          <span className={'tx' + (g.checked ? ' done' : '')}>{g.name}<small>{g.unit === 'birr' ? 'Fixed amount' : `${g.qty || 1} ${g.unit || 'pcs'} × ${f(g.price)} ETB`}{g.tpl ? ' · usual' : ''}</small></span>
        </Row>)}
        {!m.groceries?.length && !E.tpl.length && <Empty ic="bag">Add the things you buy every month. Mark them "usual" and they're ready next month.</Empty>}
        <button className="wide ghost" onClick={() => open('grocery', null)}><I n="plus" s={18} />Add item</button>
      </Card>
      <Card title="Loans">
        {E.loans.map(l => {
          const k = idx(ym) - idx(l.start) + 1, on = k >= 1 && k <= l.months, fin = k > l.months, mp = E.pay(l), to = E.savings.find(s => s.id === l.after);
          return <div key={l.id}><Row ic="receipt" tone={fin ? 'g' : ''} onClick={() => open('loan', l)} right={<b className={fin ? 'muted' : ''}>{f(mp)}</b>}>
            <span className={'tx' + (fin ? ' done2' : '')}>{l.name}<small>{on ? `Month ${k} of ${l.months} · ${f(l.total - mp * k)} left` : fin ? 'Paid off' : `Starts ${label(l.start)}`}{to ? ` · then → ${to.name}` : ''}</small></span></Row>
            {on && <div className="bar lbar"><i style={{ width: k / l.months * 100 + '%' }} /></div>}</div>;
        })}
        {!E.loans.length && <Empty ic="receipt">No loans. Nice.</Empty>}
        <button className="wide ghost" onClick={() => open('loan', null)}><I n="plus" s={18} />Add loan</button>
      </Card>
    </>}

    {tab === 'plans' && <>
      <Seg value={planSeg === 'goals' ? 'goals' : 'f'} onChange={v => setPlanSeg(v === 'goals' ? 'goals' : 'f12')} options={[['goals', 'Savings & categories'], ['f', 'Forecast']]} />
      {planSeg === 'goals' ? <>
        <Card title="Savings" action={<button className="lnk" onClick={() => open('goal', { t: 'saving' })}><I n="plus" s={16} />Add</button>}>
          {V.sav.map(s => { const bal = E.balance(s, ym), eta = E.goalETA(s); return <div key={s.id}>
            <Row ic="bank" tone="g" onClick={() => open('goal', { t: 'saving', id: s.id })} right={<span className="r"><b>{f(s.amt)}</b><small>/month</small></span>}>
              <span className="tx">{s.name}<small>{f(bal)} ETB by end of {short(ym)}{s.rate ? ` · ${s.rate}%/yr` : ''}{s.over ? ' · changed this month' : ''}</small>
                {s.freed.map(x => <em key={x.loan.id} className="chip ok"><I n="plus" s={12} />{f(x.amt)} from {x.loan.name}</em>)}</span></Row>
            {s.target > 0 && <div className="goal"><div className="bar"><i className="g" style={{ width: Math.min(100, pc(bal, s.target)) + '%' }} /></div><small>{pc(bal, s.target).toFixed(0)}% of {f(s.target)} · {eta === 'done' ? 'reached' : eta ? `reached ~${label(eta)}` : 'not reached in 20 years at this rate'}</small></div>}
          </div>; })}
          {!E.savings.length && <Empty ic="bank">Emergency fund, house, car… Add a goal with its monthly amount.</Empty>}
        </Card>
        <Card title="Categories" action={<button className="lnk" onClick={() => open('goal', { t: 'cat' })}><I n="plus" s={16} />Add</button>}>
          {V.cat.map(c => <Row key={c.id} ic="target" onClick={() => open('goal', { t: 'cat', id: c.id })} right={<span className="r"><b>{f(c.amt)}</b><small>/month</small></span>}><span className="tx">{c.name}<small>{c.note || 'Monthly'}{c.over ? ' · changed this month' : ''}</small></span></Row>)}
          {!V.cat.length && <Empty ic="target">Family support, church, eating out… anything with a monthly budget.</Empty>}
        </Card>
      </> : <Forecast E={E} fc={fc} ev={ev} n={planSeg === 'f24' ? 24 : 12} setN={n => setPlanSeg(n === 24 ? 'f24' : 'f12')} jump={y => { setYm(y); setTab('home'); }} openSettings={() => open('settings')} />}
    </>}

    {tab === 'todo' && <Card title="Daily checklist">
      <Seg value={whoSel} onChange={setWhoSel} options={[['mine', 'My list'], ['other', `${other}'s list`]]} />
      {todos.map(t => <Row key={t.id} onClick={() => open('todo', t)}>
        <Ck on={!!t.done} fn={() => { const { id, ...d } = t; put('todo', id, { ...d, done: !d.done }); }} />
        <span className={'tx' + (t.done ? ' done' : '')}>{t.text}<span className="chips2">{t.by !== t.to && <em className="chip">from {t.by}</em>}{t.remindAt && <em className="chip"><I n="clock" s={12} />{new Date(t.remindAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</em>}</span></span></Row>)}
      {!todos.length && <Empty ic="tasks">All clear.</Empty>}
      <button className="wide" onClick={() => open('todo', null)}><I n="plus" s={18} />{whoSel === 'mine' ? 'Add a task' : `Add a task for ${other}`}</button>
      <button className="wide ghost" onClick={() => enablePush(me.role, toast)}><I n="bell" s={18} />Turn on reminders on this phone</button>
    </Card>}

    <nav>{TABS.map(([k, ic, n]) => <button key={k} aria-label={n} className={(tab === k ? 'on ' : '') + (k === 'costs' ? 'fab' : '')} onClick={() => setTab(k)}><I n={ic} s={k === 'costs' ? 26 : 22} />{k !== 'costs' && n}</button>)}</nav>

    {sheet?.kind === 'income' && <IncomeSheet {...ctx} item={sheet.item} />}
    {sheet?.kind === 'grocery' && <GrocerySheet {...ctx} g={sheet.item} />}
    {sheet?.kind === 'loan' && <LoanSheet {...ctx} l={sheet.item} />}
    {sheet?.kind === 'goal' && <GoalSheet {...ctx} {...sheet.item} />}
    {sheet?.kind === 'todo' && <TodoSheet {...ctx} t={sheet.item} who={who} />}
    {sheet?.kind === 'settings' && <SettingsSheet {...ctx} logout={() => { localStorage.removeItem('kf_me'); setMe(null); close(); }} />}
    {toastEl}
  </div>;
}

function GroceryForecast({ E, V, ym }) {
  if (!E.tpl.length) return null;
  const exp = E.tpl.reduce((a, t) => a + gt({ unit: t.unit, qty: t.qty, price: E.priceAt(t.name, t.price, ym) }), 0);
  const movers = E.tpl.filter(t => (E.lastPrice(t.name) && t.unit !== 'birr')).map(t => [t.name, E.itemRate(t.name)]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  return <Card title="Groceries forecast">
    <Row ic="trend"><span className="tx"><b>{f(exp)} ETB</b><small>Expected for your usual items in {label(ym).split(' ')[0]}{V.groc ? ` · your list now: ${f(V.groc)}` : ''}</small></span></Row>
    {movers.length > 0 && <div className="movers">{movers.map(([n, r]) => <em key={n} className={'chip ' + (r > E.r ? 'warn' : 'ok')}>{n} {r >= 0 ? '+' : ''}{(r * 100).toFixed(1)}%/mo</em>)}</div>}
    <small className="foot">Based on each item's own price history, blended with ~{E.settings.inflation}% yearly inflation.</small>
  </Card>;
}

function Forecast({ E, fc, ev, n, setN, jump, openSettings }) {
  const [real, setReal] = useState(false);
  const d = fc.map(x => ({ ...x, bal: real ? x.real : x.bal }));
  const last = d.at(-1), avgLeft = fc.reduce((a, x) => a + x.left, 0) / fc.length, low = [...fc].sort((a, b) => a.left - b.left)[0];
  return <>
    <Card>
      <div className="fchd"><Seg small value={n} onChange={setN} options={[[12, '12 months'], [24, '24 months']]} /></div>
      {E.savings.length ? <BalanceChart data={d} events={ev} /> : <Empty ic="bank">Add a savings goal to project your savings balance.</Empty>}
      <Toggle on={real} onChange={setReal} title="Show in today's money" sub={`Takes away ~${E.settings.inflation}% yearly inflation, so you see what it can really buy`} />
    </Card>
    <div className="stats">
      <div><small>Saved by {short(last.ym)}</small><b className="g">{f(last.bal)}</b></div>
      <div><small>Avg left / month</small><b>{f(avgLeft)}</b></div>
      <div><small>Tightest month</small><b className={low.left < 0 ? 'neg' : ''}>{short(low.ym)}</b></div>
    </div>
    {ev.filter(e => idx(e.ym) < idx(E.now) + n).length > 0 && <Card title="What changes">{ev.filter(e => idx(e.ym) < idx(E.now) + n).map(e => <div className="evr" key={e.ym + e.text}><Badge n={e.ic} tone="g" /><span>{e.text}<small>{e.sub}</small></span><em className="tag">{short(e.ym)}</em></div>)}</Card>}
    <Card title="Month by month">
      <div className="fth"><span>Month</span><span>Saving</span><span>Left over</span></div>
      {fc.map(x => <button key={x.ym} className="ftr" onClick={() => jump(x.ym)}>
        <span>{short(x.ym)}{x.sav.some(s => s.freed.length) && <I n="plus" s={12} />}</span>
        <span className="g">{f(x.saved)}</span>
        <span className={x.left < 0 ? 'neg' : ''}>{f(x.left)}{x.band > 0 && <small>±{f(x.band)}</small>}</span>
      </button>)}
      <small className="foot">Uses your salaries, fixed costs, usual groceries, loans and goals. Market-priced costs grow with each item's price trend or ~{E.settings.inflation}%/yr. <button className="lnk in" onClick={openSettings}>Change</button></small>
    </Card>
  </>;
}

const Foot = ({ onDel, delText = 'Delete', save, ok = true, saveText = 'Save' }) => <>{onDel && <button className="danger" onClick={onDel}><I n="trash" s={18} />{delText}</button>}<button disabled={!ok} onClick={save}>{saveText}</button></>;

function IncomeSheet({ E, V, m, ym, setM, put, del, close, toast, me, item }) {
  const sal = item.salaryId && E.salaries.find(s => s.id === item.salaryId);
  const inc = item.incomeId && m.incomes.find(i => i.id === item.incomeId);
  const cur = sal && V.inc.sal.find(s => s.id === sal.id);
  const [name, setName] = useState(sal?.name ?? inc?.source ?? (item.salary ? 'Salary' : ''));
  const [owner, setOwner] = useState(sal?.owner ?? inc?.owner ?? me.role);
  const [amount, setAmount] = useState(cur?.amt ?? inc?.amount ?? null);
  const [isSal, setIsSal] = useState(!!sal || !!item.salary);
  const [payDay, setPayDay] = useState(sal?.payDay ?? 30);
  const [start, setStart] = useState(sal?.start ?? ym);
  const [scope, setScope] = useState('on');
  const changed = sal && amount !== cur.amt;
  const save = () => {
    if (sal) {
      const s = { ...sal }; delete s.id;
      Object.assign(s, { name, owner, payDay });
      let msal = m.sal;
      if (changed) {
        if (scope === 'once') msal = { ...m.sal, [sal.id]: amount };
        else { if (ym <= (s.start || ym)) s.amount = amount; else s.changes = { ...(s.changes || {}), [ym]: amount }; const { [sal.id]: _, ...rest } = m.sal; msal = rest; }
      }
      put('salary', sal.id, s); if (msal !== m.sal) setM({ sal: msal });
      toast(changed && scope === 'on' ? `Salary updated from ${label(ym)} on` : 'Saved');
    } else if (isSal) {
      put('salary', uid(), { name, owner, amount, payDay, start });
      if (inc) setM({ incomes: m.incomes.filter(i => i.id !== inc.id) });
      toast(`${name} repeats every month on the ${ord(payDay)}`);
    } else if (inc) setM({ incomes: m.incomes.map(i => (i.id === inc.id ? { ...i, source: name, owner, amount } : i)) });
    else setM({ incomes: [...m.incomes, { id: uid(), source: name, owner, amount, once: true }] });
    close();
  };
  const remove = () => {
    if (sal) { if (ym > (sal.start || '0')) { const s = { ...sal, end: shift(ym, -1) }; delete s.id; put('salary', sal.id, s); toast(`Stopped from ${label(ym)}. Earlier months keep it.`); } else del('salary', sal.id); }
    else if (inc) setM({ incomes: m.incomes.filter(i => i.id !== inc.id) });
    close();
  };
  return <Sheet open title={sal ? 'Edit salary' : inc ? 'Edit income' : isSal ? 'Add salary' : 'Add income'} onClose={close}
    foot={<Foot onDel={sal || inc ? remove : null} delText={sal ? 'Stop salary' : 'Delete'} save={save} ok={name.trim() && amount > 0} />}>
    <Field label="Source"><Text value={name} onChange={setName} placeholder="e.g. Salary, Bonus, Rent from shop" icon="wallet" /></Field>
    <Field label="Whose income"><Seg value={owner} onChange={setOwner} options={['Kal', 'Fom']} /></Field>
    <Field label={sal ? `Amount in ${label(ym)}` : 'Amount'}><Money value={amount} onChange={setAmount} /></Field>
    {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
    {!sal && <Toggle ic="repeat" on={isSal} onChange={setIsSal} title="This is a salary" sub="Comes every month on its pay day, so you don't add it again" />}
    {isSal && <>
      <Field label="Pay day" hint={`Arrives on the ${ord(payDay)} of each month${payDay > 28 ? ' (or the last day in shorter months)' : ''}.`}><DayGrid value={payDay} onChange={setPayDay} /></Field>
      {!sal && <Field label="First month"><MonthPick value={start} onChange={setStart} /></Field>}
    </>}
  </Sheet>;
}

function GrocerySheet({ E, m, ym, setM, put, del, close, g }) {
  const [name, setName] = useState(g?.name || '');
  const [qty, setQty] = useState(g?.qty ?? 1);
  const [unit, setUnit] = useState(g?.unit || 'kg');
  const [price, setPrice] = useState(g?.price ?? null);
  const [usual, setUsual] = useState(g ? !!g.tpl : true);
  const birr = unit === 'birr';
  const rate = name && E.lastPrice(name) ? E.itemRate(name) : null;
  const save = () => {
    const it = { name: name.trim(), qty: birr ? 1 : qty || 1, unit, price: price || 0 };
    let tpl = g?.tpl;
    if (usual) { tpl ||= uid(); put('grocerytpl', tpl, it); } else if (tpl) { del('grocerytpl', tpl); tpl = undefined; }
    const list = m.groceries || [];
    setM({ groceries: g ? list.map(x => (x.id === g.id ? { ...x, ...it, tpl } : x)) : [...list, { id: uid(), ...it, tpl, checked: false }] });
    close();
  };
  return <Sheet open title={g ? 'Edit item' : 'Add grocery item'} onClose={close}
    foot={<Foot onDel={g ? () => { setM({ groceries: m.groceries.filter(x => x.id !== g.id) }); close(); } : null} delText="Remove" save={save} ok={name.trim() && price > 0} />}>
    <Field label="Item"><Text value={name} onChange={setName} placeholder="e.g. Teff, Oil, Sugar" icon="bag" /></Field>
    <Field label="Unit"><Chips value={unit} options={UNITS} onChange={setUnit} /></Field>
    <div className="two">
      {!birr && <Field label="Quantity"><Money plain value={qty} onChange={setQty} suffix={unit} placeholder="1" /></Field>}
      <Field label={birr ? 'Amount' : `Price per ${unit}`}><Money value={price} onChange={setPrice} /></Field>
    </div>
    {!birr && price > 0 && <div className="calc">= <b>{f((qty || 1) * price)} ETB</b></div>}
    {rate != null && <div className="calc"><I n="trend" s={16} />Price trend: {rate >= 0 ? '+' : ''}{(rate * 100).toFixed(1)}% a month</div>}
    <Toggle ic="repeat" on={usual} onChange={setUsual} title="Usual item" sub="Bought every month, loads automatically next month" />
  </Sheet>;
}

function LoanSheet({ E, V, ym, put, del, close, toast, l }) {
  const [name, setName] = useState(l?.name || '');
  const [total, setTotal] = useState(l?.total ?? null);
  const [months, setMonths] = useState(l?.months ?? null);
  const [start, setStart] = useState(l?.start || ym);
  const [after, setAfter] = useState(l ? l.after || '' : E.savings[0]?.id || '');
  const mp = total && months ? total / months : 0, end = months ? shift(start, months) : null;
  const opts = [...E.savings.map(s => ({ v: s.id, l: s.name, sub: 'Savings goal', ic: 'bank' })), { v: '', l: 'Keep it as free money', ic: 'wallet' }];
  const share = V.net > 0 ? mp / V.net * 100 : 0;
  const save = () => { put('loan', l?.id || uid(), { name: name.trim(), total, months: Math.round(months), start, after }); toast(after ? `When it's paid off, ${f(mp)}/mo goes to savings` : 'Saved'); close(); };
  return <Sheet open title={l ? 'Edit loan' : 'Add loan'} onClose={close} foot={<Foot onDel={l ? () => { del('loan', l.id); close(); } : null} save={save} ok={name.trim() && total > 0 && months >= 1} />}>
    <Field label="Loan name"><Text value={name} onChange={setName} placeholder="e.g. Car, Phone, Equb" icon="receipt" /></Field>
    <div className="two">
      <Field label="Total to pay"><Money value={total} onChange={setTotal} /></Field>
      <Field label="Months"><Money plain value={months} onChange={setMonths} suffix="months" placeholder="12" /></Field>
    </div>
    <Field label="First payment month"><MonthPick value={start} onChange={setStart} /></Field>
    {mp > 0 && <div className="calc"><b>{f(mp)} ETB</b>/month · last payment {label(shift(start, Math.round(months) - 1))}{share ? ` · ${share.toFixed(1)}% of take-home pay` : ''}</div>}
    <Field label="When it's paid off, move the payment to" hint={after ? `From ${end ? label(end) : '…'} this saving grows by the same share of your pay the loan used to take. You can still change any month.` : 'The money shows up as "left over".'}>
      <Select value={after} options={opts} onChange={setAfter} />
    </Field>
    {!E.savings.length && <small className="foot">Tip: add a savings goal in Plans first, then pick it here.</small>}
  </Sheet>;
}

function GoalSheet({ E, V, m, ym, setM, put, del, close, toast, t, id }) {
  const isS = t === 'saving';
  const doc = id && E.list(t).find(x => x.id === id);
  const cur = id && (isS ? V.sav : V.cat).find(x => x.id === id);
  const [name, setName] = useState(doc?.name || '');
  const [note, setNote] = useState(doc?.note || '');
  const [amount, setAmount] = useState(cur?.amt ?? null);
  const [scope, setScope] = useState('on');
  const [bal, setBal] = useState(doc?.balance ?? null);
  const [rate, setRate] = useState(doc?.rate ?? null);
  const [target, setTarget] = useState(doc?.target ?? null);
  const changed = doc && amount !== cur.amt;
  const fld = isS ? 'savings' : 'cats';
  const save = () => {
    const d = { ...(doc || {}), name: name.trim(), note }; delete d.id;
    if (isS) { if (bal !== (doc?.balance ?? null)) { d.balance = bal || 0; d.balanceAt = E.now; } d.rate = rate || 0; d.target = target || 0; }
    const k = id || uid();
    let over = m[fld];
    if (!doc) d.amount = amount || 0;
    else if (changed) {
      if (scope === 'once') over = { ...over, [k]: amount || 0 };
      else {
        // "from this month on": the new number already includes money from loans paid off so far;
        // loans that finish later are still added on top automatically.
        d.changes = { ...(d.changes || {}), [ym]: amount || 0 };
        const { [k]: _, ...rest } = over; over = rest;
      }
    }
    put(t, k, d); if (over !== m[fld]) setM({ [fld]: over });
    toast(changed && scope === 'on' ? `Updated from ${label(ym)} on` : 'Saved'); close();
  };
  return <Sheet open title={(doc ? 'Edit ' : 'Add ') + (isS ? 'savings goal' : 'category')} onClose={close} foot={<Foot onDel={doc ? () => { del(t, id); close(); } : null} save={save} ok={name.trim()} />}>
    <Field label="Name"><Text value={name} onChange={setName} placeholder={isS ? 'e.g. Emergency fund, House' : 'e.g. Family support, Church'} icon={isS ? 'bank' : 'target'} /></Field>
    <Field label={doc ? `Monthly amount in ${label(ym)}` : 'Monthly amount'}><Money value={amount} onChange={setAmount} /></Field>
    {cur?.freed?.length > 0 && <div className="calc ok"><I n="plus" s={16} />Includes {cur.freed.map(x => `${f(x.amt)} from ${x.loan.name}`).join(', ')} (paid off)</div>}
    {cur?.over && <button className="lnk in" onClick={() => { const { [id]: _, ...rest } = m[fld]; setM({ [fld]: rest }); close(); }}>Changed this month. Undo and use the usual {f(cur.auto ?? atMonth(doc, ym).amount)}</button>}
    {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
    {isS && <>
      <div className="two">
        <Field label="Saved so far" hint="Balance today"><Money value={bal} onChange={setBal} /></Field>
        <Field label="Interest" hint="Bank's yearly rate"><Money plain value={rate} onChange={setRate} suffix="%/yr" placeholder="e.g. 7" /></Field>
      </div>
      <Field label="Target (optional)" hint="We'll estimate when you reach it."><Money value={target} onChange={setTarget} /></Field>
    </>}
    <Field label={isS ? 'Bank / where it goes' : 'Note'}><Text value={note} onChange={setNote} placeholder={isS ? 'e.g. CBE, Awash' : 'Optional'} icon="note" /></Field>
  </Sheet>;
}

function TodoSheet({ put, del, close, me, other, t, who }) {
  const [text, setText] = useState(t?.text || '');
  const [to, setTo] = useState(t?.to || who);
  const [at, setAt] = useState(() => { if (!t?.remindAt) return ''; const d = new Date(t.remindAt); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); });
  const save = () => { put('todo', t?.id || uid(), { text: text.trim(), by: t?.by || me.role, to, remindAt: at ? new Date(at).getTime() : null, done: t?.done || false }); close(); };
  return <Sheet open title={t ? 'Edit task' : 'New task'} onClose={close} foot={<Foot onDel={t ? () => { del('todo', t.id); close(); } : null} save={save} ok={text.trim()} />}>
    <Field label="What needs doing?"><Text value={text} onChange={setText} placeholder="e.g. Pay the electricity bill" icon="tasks" autoFocus={!t} /></Field>
    <Field label="For"><Seg value={to} onChange={setTo} options={[[me.role, 'Me'], [other, other]]} /></Field>
    <Field label="Remind at" hint="A notification goes to that person's phone."><DateTime value={at} onChange={setAt} /></Field>
  </Sheet>;
}

function SettingsSheet({ E, put, close, toast, me, logout }) {
  const [infl, setInfl] = useState(E.settings.inflation);
  return <Sheet open title="Settings" onClose={close} foot={<Foot save={() => { put('setting', 'main', { ...E.settings, inflation: infl ?? 15 }); toast('Forecast updated'); close(); }} ok={infl != null} />}>
    <div className="who"><i className="av">{me.name[0].toUpperCase()}</i><span><b>{me.name}</b><small>{me.role === 'Kal' ? 'Husband' : 'Wife'} · this phone</small></span><button className="lnk" onClick={logout}>Switch person</button></div>
    <Field label="Expected yearly inflation" hint="Used to grow market-priced costs in future months. Ethiopia's official rate was 14.9% in Sep 2026. Shared with both phones.">
      <Money plain value={infl} onChange={setInfl} suffix="% / yr" />
    </Field>
  </Sheet>;
}
