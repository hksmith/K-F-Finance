import { useState, useMemo, useEffect } from 'react';
import { useData, uid, API } from './store';
import { engine, f, nowYM, idx, shift, label, short, ord, daysIn, todayISO, sum, skind, TITHE } from './calc';
import { ecToday, ecLabel } from './ethiopian';
import { I, Logo, Badge, Card, Row, Ck, Empty, Field, Text, Money, Select, Seg, Toggle, DateTime, Sheet, Ring, BalanceChart, useToast } from './ui';
import { Budget, IncomeSheet, GrocerySheet, LoanSheet, EqubSheet, GoalSheet, BuySheet, BillSheet, OnceSheet, PaidSheet, UseSheet, FI } from './budget';
import { Spend, SpendSheet } from './spend';
import { Insights } from './insights';

const iconFor = k => FI[k] || (k.startsWith('Loan') ? 'receipt' : k.startsWith('Savings') ? 'bank' : k.startsWith('Equb') ? 'coins' : 'target');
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
  const [tab, setTab] = useState(() => (new URLSearchParams(location.search).has('spend') ? 'spend' : 'home'));
  const [ym, setYm] = useState(nowYM());
  const [whoSel, setWhoSel] = useState('mine');
  const [brk, setBrk] = useState(() => localStorage.getItem('kf_brk2') === '1'); // closed by default
  const [sheet, setSheet] = useState(null); // { kind, item }
  const [toastEl, toast] = useToast();
  const E = useMemo(() => engine(docs), [docs]);
  useEffect(() => { if (new URLSearchParams(location.search).has('spend')) { history.replaceState(null, '', location.pathname); setSheet({ kind: 'spend', item: null }); } }, []);
  if (!me) return <Setup onDone={u => { localStorage.setItem('kf_me', JSON.stringify(u)); setMe(u); }} />;

  const V = E.view(ym), m = V.m;
  const setM = p => put('month', ym, { ...m, ...p });
  const open = (kind, item) => setSheet({ kind, item });
  const close = () => setSheet(null);
  const now = E.now, isNow = ym === now;
  const other = me.role === 'Kal' ? 'Fom' : 'Kal';
  const who = whoSel === 'mine' ? me.role : other;
  const made = t => t.at || parseInt(String(t.id).slice(-8), 36) || 0; // when it was created (older tasks: read from their id)
  const todos = E.list('todo').filter(t => t.to === who).sort((a, b) => !!a.done - !!b.done || made(b) - made(a));
  const TABS = [['home', 'home', 'Home'], ['budget', 'wallet', 'Budget'], ['spend', 'plus', 'Spend'], ['insights', 'trend', 'Insights'], ['todo', 'tasks', 'To-do']];
  const ctx = { E, V, m, ym, setM, put, del, close, toast, me, other, open };

  // Next pay day this month
  const today = new Date().getDate();
  const nextPay = isNow && V.inc.sal.filter(s => !s.got && s.amt > 0).flatMap(s => s.dates.slice(0, 1).map(d => ({ ...s, day: d.day ?? 0, ec: d.ec }))).sort((a, b) => a.day - b.day)[0];

  // Spending this month (from the log)
  const actual = E.spentIn(ym); // logged spending + bills/categories marked paid/used (one number everywhere)
  const spendPlan = sum(E.buckets(ym).filter(b => b.key !== 'Rent'), b => b.plan);
  const loggedToday = (E.spendByMonth[now] || []).some(s => s.date === todayISO());
  // Money free right now (this month): income that has arrived, minus 10%, minus what goes to savings/loans/equb, minus logged spending
  const arrived = s => s.got; // pay day is only the expected date; it counts once you tap "Mark received"
  const inSoFar = sum(V.inc.sal.filter(arrived), s => s.amt) + sum(m.incomes, i => i.amount);
  const toCome = V.inc.sal.filter(s => !arrived(s) && s.amt > 0);
  // Money right now: what has come in (marked received, after 10%) minus what has gone out (logged spending + costs marked paid)
  const act = E.actual(ym), bks = E.buckets(ym);
  const paidExtra = 0; // already inside `actual` (spentIn)
  const isMove = x => x.key.startsWith('loan:') || x.key.startsWith('equb:') || x.saving;
  const paidLE = sum(V.payables.filter(x => x.paid && isMove(x)), x => x.paidAmt);
  const received = inSoFar * (1 - TITHE) + V.eqFree + V.covered; // + money from savings/extra income/other for one-time costs
  const outSoFar = actual + paidExtra + paidLE;
  const inHand = received - outSoFar;
  // Still promised this month: savings, unpaid loans/equb, and what's left in each budget that isn't paid yet
  const unsaved = sum(V.payables.filter(x => !x.paid && x.saving), x => x.amt);
  const unpaidLE = sum(V.payables.filter(x => !x.paid && (x.key.startsWith('loan:') || x.key.startsWith('equb:'))), x => x.amt);
  const stillBudgeted = sum(bks.filter(b => !m.paid[b.key]), b => Math.max(0, b.plan - E.usedOf(b.key, ym)));
  const promised = unsaved + unpaidLE + stillBudgeted;
  const coming = sum(toCome, s => s.amt) * (1 - TITHE);
  const endOfMonth = inHand + coming - promised;
  const dueBills = V.payables.filter(x => !x.paid && !x.key.startsWith('loan:') && !x.key.startsWith('equb:'));
  const items = m.groceries || [];
  const A = E.asbeza(ym), asbSpent = A.spent, asbLeft = A.left;
  const emg = E.savings.find(s => skind(s) === 'emergency');
  const emgBal = emg && E.balance(emg, now), ess = E.view(now).essentials;

  const tips = [];
  if (V.net > 0) {
    const sr = pc(V.saved, V.net);
    if (V.left < 0) tips.push(['bad', `You've planned ${f(-V.left)} ETB more than you have. Trim a category or move a saving date.`]);
    const gap = V.net * 0.2 - V.saved;
    if (E.savings.length && gap > Math.max(500, V.net * 0.01)) tips.push(['warn', `You're saving ${Math.floor(sr)}% of take-home pay. Many planners aim for 20%: ${f(gap)} ETB more a month would get you there.`]);
    if (!emg) tips.push(['warn', `No emergency fund yet. 3 months of your costs is about ${f(Math.round(ess * 3 / 1000) * 1000)} ETB. Set it up in Budget → Savings.`]);
    if (V.left > V.net * 0.1) tips.push(['ok', `${f(V.left)} ETB has no job yet. Give it one: a goal, or the emergency fund.`]);
    const lp = sum(V.loans, l => l.pay);
    if (pc(lp, V.net) > 30) tips.push(['warn', `Loans take ${pc(lp, V.net).toFixed(0)}% of take-home pay. Avoid new loans until one finishes.`]);
  }
  const showMonth = tab === 'home' || tab === 'budget' || tab === 'spend';

  return <div className="app">
    <header>
      <div className="br"><Logo s={32} /><span>K&amp;F Finance<small>{ecLabel(ecToday(), true)}</small></span></div>
      <div className="me"><span className={'pill' + (pending ? ' wait' : '')}><I n={pending ? 'refresh' : 'check'} s={14} />{pending ? `${pending} waiting` : 'Synced'}</span>
        <button className="av" aria-label="Settings" onClick={() => open('settings')}>{me.name[0].toUpperCase()}</button></div>
    </header>

    {showMonth && <div className="mo">
      <button aria-label="Previous month" onClick={() => setYm(shift(ym, -1))}><I n="left" /></button>
      <div className="mol"><b>{label(ym)}</b>{V.ahead > 0 && !V.stored ? <em className="tag fc">Forecast</em> : !isNow ? <button className="tag" onClick={() => setYm(now)}>Back to today</button> : <em className="tag now">This month</em>}</div>
      <button aria-label="Next month" onClick={() => setYm(shift(ym, 1))}><I n="right" /></button>
    </div>}
    {!V.stored && V.from && (tab === 'home' || tab === 'budget') && <div className="note"><I n="refresh" s={14} />{V.grow > 0 ? `Estimated from ${label(V.from)} with prices up ~${((Math.pow(1 + E.r, V.grow) - 1) * 100).toFixed(1)}%.` : `Carried over from ${label(V.from)}.`} Edit anything to save it for {label(ym)}.</div>}

    {tab === 'home' && <>
      <div className="hero">
        <div className="herotop"><small>Left over in {label(ym).split(' ')[0]}</small>{V.band > 0 && <em className="tag fc">±{f(V.band)}</em>}</div>
        <h1 className={V.left < 0 ? 'neg' : ''}>{f(V.left)}<em> ETB</em></h1>
        {V.band > 0 && <div className="range">Likely between <b>{f(V.left - V.band)}</b> and <b>{f(V.left + V.band)}</b> ETB, prices and "sometimes" costs can move.</div>}
        <div className="sub"><span><i className="dotc a" />Take-home {f(V.net)}</span><span><i className="dotc m" />10% set aside {f(V.tithe)}</span></div>
        <div className="meter" aria-hidden="true"><i style={{ width: Math.min(100, pc(V.spent - V.saved, V.net)) + '%' }} /><i className="s" style={{ width: Math.min(100, pc(V.saved, V.net)) + '%' }} /></div>
        <div className="legend"><span><i className="dotc a" />Costs {f(V.spent - V.saved)}</span><span><i className="dotc g" />Savings {f(V.saved)}</span><span><i className="dotc m" />Free {f(Math.max(0, V.left))}</span></div>
        {V.eqFree > 0 && <div className="range">Includes your equb payout of {f(V.eqFree)} ETB.</div>}
      </div>

      {isNow && <Card title="Money right now" action={<span className="muted">{new Date().toLocaleDateString('en', { month: 'short', day: 'numeric' })}</span>}>
        <div className="cash"><small>In hand</small><b className={inHand < 0 ? 'neg' : ''}>{f(inHand)}<em> ETB</em></b>
          <div className="cashl">
            <span><span>Received this month (after 10%){V.covered > 0 ? ' + for one-time costs' : ''}</span><b>+{f(received)}</b></span>
            <span><span>Spent, paid &amp; saved so far</span><b>−{f(outSoFar)}</b></span>
          </div>
          <div className="cashl promised">
            <span><span>Still promised this month</span><b>{f(promised)}</b></span>
            {unsaved > 0 && <span className="sub2"><span>Savings not moved yet</span><b>{f(unsaved)}</b></span>}
            {unpaidLE > 0 && <span className="sub2"><span>Loans &amp; equb not paid yet</span><b>{f(unpaidLE)}</b></span>}
            {stillBudgeted > 0 && <span className="sub2"><span>Bills &amp; budgets not used yet</span><b>{f(stillBudgeted)}</b></span>}
          </div>
          {toCome.length > 0 && <p className="hint"><I n="calendar" s={16} />Not received yet: {toCome.map(s => { const d = s.dates[0]?.day; return `${s.owner}'s ${s.name.toLowerCase()} ${f(s.amt)}${d ? (d < today ? ` (expected the ${ord(d)}, late)` : d === today ? ' (expected today)' : ` (expected the ${ord(d)})`) : ''}`; }).join(', ')}. Tap "Mark received" in Budget → Income when it arrives.</p>}
          <p className={'hint ' + (endOfMonth < 0 ? 'warn' : 'ok')}><I n={endOfMonth < 0 ? 'trend' : 'check'} s={16} />When everything comes in and is paid as planned, you'll end the month with about <b>{f(endOfMonth)} ETB</b>.</p>
        </div>
      </Card>}

      {isNow && <button className={'nextpay' + (!loggedToday && new Date().getHours() >= 18 ? ' nudge' : '')} onClick={() => { setTab('spend'); if (!loggedToday) open('spend', null); }}>
        <Badge n="receipt" tone={actual > spendPlan ? 'bad' : ''} /><span><small>Really spent this month</small><b>{f(actual)} <span className="muted">of {f(spendPlan)} planned</span></b></span>
        <span className="r"><b>{loggedToday ? <><I n="check" s={14} /> Today</> : 'Log today'}</b><small>{loggedToday ? 'logged' : 'tap to add'}</small></span></button>}

      {V.budget > 0 && ym <= now && <button className="nextpay" onClick={() => { sessionStorage.setItem('kf_bseg', 'costs'); setTab('budget'); }}>
        <Badge n="bag" tone={asbLeft < 0 ? 'bad' : ''} /><span><small>Asbeza left</small><b className={asbLeft < 0 ? 'neg' : ''}>{f(asbLeft)} <span className="muted">of {f(V.budget)}</span></b>
          <span className="bar mini"><i className={asbLeft < 0 ? 'bad' : ''} style={{ width: Math.min(100, asbSpent / V.budget * 100) + '%' }} /></span></span>
        <span className="r"><b>{A.done}/{A.total}</b><small>items bought</small></span></button>}

      {ym <= now && (V.payables.length + V.inc.sal.length) > 0 && (() => {
        const items = [...V.inc.sal.filter(x => x.amt > 0).map(x => ({ name: `${x.owner}'s salary`, done: x.got, word: 'received' })), ...V.payables.map(x => ({ name: x.name, done: x.paid, word: x.saving ? 'saved' : 'paid' }))];
        const done = items.filter(x => x.done).length, left = items.filter(x => !x.done);
        return <Card title={`${isNow ? 'This month' : label(ym).split(' ')[0]}: ${done} of ${items.length} done`} action={<button className="lnk" onClick={() => setTab('budget')}>Open<I n="right" s={16} /></button>}>
          <div className="bar"><i className={done === items.length ? 'g' : ''} style={{ width: done / items.length * 100 + '%' }} /></div>
          {left.length ? <p className="hint"><I n="tasks" s={16} />Not done yet: {left.slice(0, 5).map(x => x.name).join(', ')}{left.length > 5 ? ` and ${left.length - 5} more` : ''}. Mark them in Budget as they happen.</p>
            : <p className="hint ok"><I n="check" s={16} />Everything received, paid and saved. 🎉</p>}
        </Card>;
      })()}

      {nextPay && <button className={'nextpay' + (nextPay.day < today ? ' nudge' : '')} onClick={() => setTab('budget')}><Badge n="calendar" /><span><small>{nextPay.day < today ? 'Waiting for (late)' : 'Next money in'}</small><b>{nextPay.name} · {nextPay.owner}</b></span><span className="r"><b>{f(nextPay.per)}</b><small>{nextPay.day < today ? `expected ${nextPay.ec ? ecLabel(nextPay.ec) : 'the ' + ord(nextPay.day)}` : `${nextPay.day === today ? 'expected today' : `in ${nextPay.day - today} day${nextPay.day - today > 1 ? 's' : ''}`} · ${nextPay.ec ? ecLabel(nextPay.ec) : ord(nextPay.day)}`}</small></span></button>}

      <div className="stats">
        <div><small>Income</small><b>{f(V.total)}</b></div>
        <div><small>Planned</small><b>{f(V.spent)}</b></div>
        <div><small>Saving</small><b className="g">{f(V.saved)}</b></div>
      </div>

      {emg && <Card title="Emergency fund" action={<button className="lnk" onClick={() => open('goal', { t: 'saving', id: emg.id })}>Edit<I n="right" s={16} /></button>}>
        <div className="emg"><Ring pct={pc(emgBal, E.target(emg))} title={`${(emgBal / Math.max(1, ess)).toFixed(1)} months`} sub="of costs covered" tone="g" />
          <div><b>{f(emgBal)} <span className="muted">of {f(E.target(emg))} ETB</span></b><small>Target: {emg.emergency || 3} months × {f(ess)} ETB of monthly costs. {E.goalETA(emg) === 'done' ? 'Reached!' : E.goalETA(emg) ? `Reached ~${label(E.goalETA(emg))}.` : ''}</small></div></div>
      </Card>}

      {tips.length > 0 && <Card title="Worth a look">{tips.map(([t, s], i) => <div key={i} className={'tipr ' + t}><I n={t === 'ok' ? 'spark' : t === 'bad' ? 'x' : 'trend'} s={16} /><span>{s}</span></div>)}</Card>}

      <Card title="Savings, next 12 months" action={<button className="lnk" onClick={() => setTab('insights')}>Full forecast<I n="right" s={16} /></button>}>
        {E.savings.length ? <>
          <BalanceChart data={E.forecast(12)} events={E.events(12)} />
          {E.events(12).slice(0, 3).map(e => <div className="evr" key={e.ym + e.text}><Badge n={e.ic} tone="g" /><span>{e.text}<small>{e.sub}</small></span><em className="tag">{short(e.ym)}</em></div>)}
        </> : <Empty ic="bank">Add a savings goal in Budget → Savings to see how your savings grow, month by month.</Empty>}
      </Card>

      <section><button className="fold" aria-expanded={brk} onClick={() => { localStorage.setItem('kf_brk2', brk ? '0' : '1'); setBrk(!brk); }}><h3>Where the money goes</h3><span className="foldr">{!brk && <small>{V.rows.length} lines</small>}<I n={brk ? 'up' : 'down'} s={20} /></span></button>
        {brk && <div className="foldbody">{V.rows.length ? [...V.rows].sort((a, b) => b[1] - a[1]).map(([k, v]) => <div className="it" key={k}><Badge n={iconFor(k)} tone={k.startsWith('Savings') ? 'g' : ''} /><div className="gr"><div className="l"><span>{k}</span><b>{f(v)}</b></div><div className="bar"><i className={k.startsWith('Savings') ? 'g' : ''} style={{ width: Math.min(100, pc(v, V.net)) + '%' }} /></div></div><span className="pc">{pc(v, V.net).toFixed(1)}%</span></div>) : <Empty ic="receipt">Nothing planned yet. Add costs to see the split.</Empty>}</div>}
      </section>
    </>}

    {tab === 'budget' && <Budget {...ctx} />}
    {tab === 'spend' && <Spend {...ctx} />}
    {tab === 'insights' && <Insights E={E} open={open} jump={y => { setYm(y); setTab('home'); }} />}

    {tab === 'todo' && <Card title="Daily checklist">
      <Seg value={whoSel} onChange={setWhoSel} options={[['mine', 'My list'], ['other', `${other}'s list`]]} />
      {todos.map(t => <Row key={t.id} onClick={() => open('todo', t)}>
        <Ck on={!!t.done} fn={() => { const { id, ...d } = t; put('todo', id, { ...d, done: !d.done }); }} />
        <span className={'tx' + (t.done ? ' done' : '')}>{t.text}<span className="chips2">{t.by !== t.to && <em className="chip">from {t.by}</em>}{t.remindAt && <em className="chip"><I n="clock" s={12} />{new Date(t.remindAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</em>}</span></span></Row>)}
      {!todos.length && <Empty ic="tasks">All clear.</Empty>}
      <button className="wide" onClick={() => open('todo', null)}><I n="plus" s={18} />{whoSel === 'mine' ? 'Add a task' : `Add a task for ${other}`}</button>
      <button className="wide ghost" onClick={() => enablePush(me.role, toast)}><I n="bell" s={18} />Turn on reminders on this phone</button>
    </Card>}

    <nav>{TABS.map(([k, ic, n]) => <button key={k} aria-label={n} className={(tab === k ? 'on ' : '') + (k === 'spend' ? 'fab' : '')} onClick={() => setTab(k)}><I n={ic} s={k === 'spend' ? 28 : 22} />{k !== 'spend' && n}</button>)}</nav>

    {sheet?.kind === 'income' && <IncomeSheet {...ctx} item={sheet.item} />}
    {sheet?.kind === 'grocery' && <GrocerySheet {...ctx} g={sheet.item} />}
    {sheet?.kind === 'buy' && <BuySheet {...ctx} g={sheet.item} />}
    {sheet?.kind === 'bill' && <BillSheet {...ctx} b={sheet.item} />}
    {sheet?.kind === 'once' && <OnceSheet {...ctx} o={sheet.item} />}
    {sheet?.kind === 'loan' && <LoanSheet {...ctx} l={sheet.item} />}
    {sheet?.kind === 'equb' && <EqubSheet {...ctx} q={sheet.item} />}
    {sheet?.kind === 'goal' && <GoalSheet {...ctx} {...sheet.item} />}
    {sheet?.kind === 'spend' && <SpendSheet {...ctx} s={sheet.item?.preset ? null : sheet.item} preset={sheet.item?.preset} />}
    {sheet?.kind === 'paid' && <PaidSheet {...ctx} {...sheet.item} />}
    {sheet?.kind === 'use' && <UseSheet {...ctx} sid={sheet.item.sid} />}
    {sheet?.kind === 'todo' && <TodoSheet {...ctx} t={sheet.item} who={who} />}
    {sheet?.kind === 'settings' && <SettingsSheet {...ctx} logout={() => { localStorage.removeItem('kf_me'); setMe(null); close(); }} />}
    {toastEl}
  </div>;
}

const Foot = ({ onDel, save, ok = true }) => <>{onDel && <button className="danger" onClick={onDel}><I n="trash" s={18} />Delete</button>}<button disabled={!ok} onClick={save}>Save</button></>;

function TodoSheet({ put, del, close, me, other, t, who }) {
  const [text, setText] = useState(t?.text || '');
  const [to, setTo] = useState(t?.to || who);
  const [at, setAt] = useState(() => { if (!t?.remindAt) return ''; const d = new Date(t.remindAt); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); });
  const save = () => { put('todo', t?.id || uid(), { text: text.trim(), by: t?.by || me.role, to, remindAt: at ? new Date(at).getTime() : null, done: t?.done || false, at: t?.at || Date.now() }); close(); };
  return <Sheet open title={t ? 'Edit task' : 'New task'} onClose={close} foot={<Foot onDel={t ? () => { del('todo', t.id); close(); } : null} save={save} ok={text.trim()} />}>
    <Field label="What needs doing?"><Text value={text} onChange={setText} placeholder="e.g. Pay the electricity bill" icon="tasks" autoFocus={!t} /></Field>
    <Field label="For"><Seg value={to} onChange={setTo} options={[[me.role, 'Me'], [other, other]]} /></Field>
    <Field label="Remind at" hint="A notification goes to that person's phone."><DateTime value={at} onChange={setAt} /></Field>
  </Sheet>;
}

function SettingsSheet({ E, put, close, toast, me, logout }) {
  const [infl, setInfl] = useState(E.settings.inflation);
  const [remind, setRemind] = useState(E.settings.remind);
  const [at, setAt] = useState(E.settings.remindAt);
  const save = () => { put('setting', 'main', { ...E.settings, inflation: infl ?? 15, remind, remindAt: at }); toast('Settings saved'); close(); };
  return <Sheet open title="Settings" onClose={close} foot={<Foot save={save} ok={infl != null} />}>
    <div className="who"><i className="av">{me.name[0].toUpperCase()}</i><span><b>{me.name}</b><small>{me.role === 'Kal' ? 'Husband' : 'Wife'} · this phone</small></span><button className="lnk" onClick={logout}>Switch person</button></div>
    <Toggle ic="bell" on={remind} onChange={setRemind} title="End-of-day spending reminder" sub="A notification if you haven't logged anything that day. Turn on reminders in To-do on each phone." />
    {remind && <Field label="Remind at (Addis Ababa time)"><Select value={at} onChange={setAt} options={['18:00', '19:00', '20:00', '20:30', '21:00', '21:30', '22:00', '23:00']} icon="clock" /></Field>}
    <Field label="App version" hint="If this doesn't show the latest version after an update, close the app fully and open it again."><div className="inp ro"><b>v17</b><span className="sfx">Spend in sync</span></div></Field>
    <Field label="Expected yearly inflation" hint="Used to grow market-priced costs in future months. Ethiopia's official rate was 14.9% in Sep 2026. Shared with both phones.">
      <Money plain value={infl} onChange={setInfl} suffix="% / yr" />
    </Field>
  </Sheet>;
}
