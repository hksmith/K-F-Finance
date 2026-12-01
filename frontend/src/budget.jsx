import { useState } from 'react';
import { uid } from './store';
import { FIXED, UNITS, PRICEY, gt, f, idx, shift, label, short, ord, daysIn, atMonth, sum, payDates, payText, loanPlan, loanTotal, paidBy, equbMonthly, equbMonths, equbEnd, equbPot, equbOn } from './calc';
import { ecLabel, toEc, EC_MONTHS } from './ethiopian';
import { I, Badge, Card, Row, Ck, Empty, Field, Text, Money, Amount, Select, Seg, Chips, Toggle, DayGrid, MonthPick, Sheet } from './ui';

export const FI = { Rent: 'home', Electricity: 'bolt', Water: 'drop', Guard: 'shield', Asbeza: 'bag', 'Transport (Kal)': 'bus', 'Transport (Fom)': 'bus', Wifi: 'wifi', Groceries: 'bag' };
const pc = (a, b) => (b > 0 ? a / b * 100 : 0);
const gDate = (ym, d) => new Date(+ym.slice(0, 4), +ym.slice(5) - 1, d).toLocaleDateString('en', { month: 'short', day: 'numeric' });

export function Budget(c) {
  const [seg, setSeg] = useState(() => sessionStorage.getItem('kf_bseg') || 'income');
  const go = v => { sessionStorage.setItem('kf_bseg', v); setSeg(v); };
  return <>
    <Seg value={seg} onChange={go} options={[['income', 'Income'], ['costs', 'Costs'], ['save', 'Savings']]} />
    {seg === 'income' && <Income {...c} />}
    {seg === 'costs' && <Costs {...c} />}
    {seg === 'save' && <Saving {...c} />}
  </>;
}

// ---------------- Income ----------------
function Income({ E, V, m, ym, setM, open }) {
  const isNow = ym === E.now, today = new Date().getDate(), dim = daysIn(ym);
  const marks = V.inc.sal.flatMap(s => s.dates.filter(d => d.day).map(d => ({ ...s, day: d.day })));
  return <>
    <Card title="Salaries" action={<button className="lnk" onClick={() => open('income', { salary: true })}><I n="plus" s={16} />Add</button>}>
      {marks.length > 0 && <div className="tl" aria-label="Pay days this month">
        <div className="tlbar">{isNow && <i className="today" style={{ left: `${(today - 0.5) / dim * 100}%` }}><em>Today</em></i>}
          {marks.map((s, i) => <b key={s.id + i} className={s.got ? 'got' : ''} style={{ left: `${(s.day - 0.5) / dim * 100}%` }} title={s.name}>{s.owner[0]}</b>)}</div>
        <div className="tlx"><span>1</span><span>{Math.round(dim / 2)}</span><span>{dim}</span></div>
      </div>}
      {V.inc.sal.map(s => <Row key={s.id} ic="repeat" onClick={() => open('income', { salaryId: s.id })}
        right={<span className="r"><b>{f(s.amt)}</b>{s.over ? <small>this month</small> : s.dates.length > 1 ? <small>{s.dates.length} paydays</small> : null}</span>}>
        <span className="tx">{s.name}<span className="chips2"><em className="chip">{s.owner}</em>
          {s.payDay && s.dates.map((d, i) => <em key={i} className="chip"><I n="calendar" s={12} />{s.cal === 'ec' ? `${ecLabel(d.ec)} · ${d.early ? gDate(`${d.g.y}-${d.g.m}`, d.g.d) + ', early' : gDate(ym, d.day)}` : ord(d.day)}</em>)}
          {s.payDay && !s.dates.length && <em className="chip warn">No pay day falls in {short(ym)}</em>}
          {ym <= E.now && s.payDay && s.dates.some(d => d.day) && <em className={'chip ' + (s.got ? 'ok' : '')} role="button" onClick={e => { e.stopPropagation(); setM({ got: { ...m.got, [s.id]: !s.got } }); }}>{s.got ? <><I n="check" s={12} />Received</> : 'Mark received'}</em>}</span></span>
      </Row>)}
      {!V.inc.sal.length && <Empty ic="repeat">Add your salaries once. They repeat every month on their pay day.</Empty>}
    </Card>
    {V.eqIn.length > 0 && <Card title="Equb payout this month">{V.eqIn.map(q => { const s = E.savings.find(x => x.id === q.to); return <Row key={q.id} ic="coins" tone="g" right={<b className="g">+{f(q.pot)}</b>}><span className="tx">{q.name}<small>{s ? `Goes to ${s.name}` : 'Free to spend or save. Counted in "left over".'}</small></span></Row>; })}</Card>}
    <Card title="Other income this month" action={<button className="lnk" onClick={() => open('income', { salary: false })}><I n="plus" s={16} />Add</button>}>
      {m.incomes.map(i => <Row key={i.id} ic="wallet" onClick={() => open('income', { incomeId: i.id })} right={<b>{f(i.amount)}</b>}>
        <span className="tx">{i.source}<span className="chips2"><em className="chip">{i.owner}</em>{!i.once && <em className="chip warn">Repeats (old entry) · tap to make it a salary</em>}</span></span></Row>)}
      {!m.incomes.length && <Empty ic="wallet">Bonuses, gifts, side jobs. These count for this month only.</Empty>}
    </Card>
    <div className="totbar"><span>Total income</span><b>{f(V.total)} ETB</b></div>
  </>;
}

// ---------------- Costs ----------------
function Costs({ E, V, m, ym, setM, open }) {
  return <>
    <Card title="Fixed costs" action={<span className="muted">{f(sum(FIXED, k => m.fixed[k]))} ETB</span>}>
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
        const k = idx(ym) - idx(l.start) + 1, on = k >= 1 && k <= l.months, fin = k > l.months, tot = loanTotal(l), mp = loanPlan(l)[k - 1] || 0, to = E.savings.find(s => s.id === l.after);
        return <div key={l.id}><Row ic="receipt" tone={fin ? 'g' : ''} onClick={() => open('loan', l)} right={<b className={fin || !on ? 'muted' : ''}>{on ? f(mp) : fin ? 'Done' : '–'}</b>}>
          <span className={'tx' + (fin ? ' done2' : '')}>{l.name}<small>{on ? `Month ${k} of ${l.months} · ${f(tot - paidBy(l, ym))} left` : fin ? 'Paid off' : `Starts ${label(l.start)}`}{l.mode === 'custom' ? ' · own schedule' : ''}{to ? ` · then → ${to.name}` : ''}</small></span></Row>
          {on && <div className="bar lbar"><i style={{ width: pc(paidBy(l, ym), tot) + '%' }} /></div>}</div>;
      })}
      {!E.loans.length && <Empty ic="receipt">No loans. Nice.</Empty>}
      <button className="wide ghost" onClick={() => open('loan', null)}><I n="plus" s={18} />Add loan</button>
    </Card>
  </>;
}

// ---------------- Savings, equb, categories ----------------
function Saving({ E, V, ym, open }) {
  return <>
    <Card title="Savings" action={<button className="lnk" onClick={() => open('goal', { t: 'saving' })}><I n="plus" s={16} />Add</button>}>
      {V.sav.map(s => { const bal = E.balance(s, ym), tgt = E.target(s), eta = E.goalETA(s); return <div key={s.id}>
        <Row ic={s.emergency ? 'shield' : 'bank'} tone="g" onClick={() => open('goal', { t: 'saving', id: s.id })} right={<span className="r"><b>{f(s.amt)}</b><small>/month</small></span>}>
          <span className="tx">{s.name}<small>{f(bal)} ETB by end of {short(ym)}{s.rate ? ` · ${s.rate}%/yr` : ''}{s.over ? ' · changed this month' : ''}</small>
            <span className="chips2">{s.emergency > 0 && <em className="chip">Emergency · {s.emergency} months of costs</em>}{s.freed.map(x => <em key={x.loan.id} className="chip ok"><I n="plus" s={12} />{f(x.amt)} from {x.loan.name}</em>)}</span></span></Row>
        {tgt > 0 && <div className="goal"><div className="bar"><i className="g" style={{ width: Math.min(100, pc(bal, tgt)) + '%' }} /></div><small>{pc(bal, tgt).toFixed(0)}% of {f(tgt)} · {eta === 'done' ? 'reached' : eta ? `reached ~${label(eta)}` : 'not reached in 20 years at this rate'}</small></div>}
      </div>; })}
      {!E.savings.length && <Empty ic="bank">Emergency fund, house, car… Add a goal with its monthly amount.</Empty>}
    </Card>
    <Card title="Equb" action={<button className="lnk" onClick={() => open('equb', null)}><I n="plus" s={16} />Add</button>}>
      {E.equbs.map(q => { const on = equbOn(q, ym), done = ym > equbEnd(q), to = E.savings.find(s => s.id === q.to); return <Row key={q.id} ic="coins" tone={done ? 'g' : ''} onClick={() => open('equb', q)} right={<span className="r"><b className={on ? '' : 'muted'}>{on ? f(equbMonthly(q)) : done ? 'Done' : '–'}</b>{on && <small>/month</small>}</span>}>
        <span className={'tx' + (done ? ' done2' : '')}>{q.name}<small>{f(q.amount)} {q.freq === 'weekly' ? 'a week' : 'a month'} · {q.members} people · ends {short(equbEnd(q))}</small>
          {q.turn && <span className="chips2"><em className={'chip ' + (q.turn <= E.now ? 'ok' : '')}>{q.turn < E.now ? 'Collected' : 'Our turn'} {short(q.turn)} · {f(equbPot(q))}{to ? ' → ' + to.name : ''}</em></span>}</span></Row>; })}
      {!E.equbs.length && <Empty ic="coins">In an equb? Add it to plan the contributions and your payout month.</Empty>}
    </Card>
    <Card title="Spending categories" action={<button className="lnk" onClick={() => open('goal', { t: 'cat' })}><I n="plus" s={16} />Add</button>}>
      {V.cat.map(c => { const p = c.kind === 'sometimes' ? E.pot(c, ym) : null; return <Row key={c.id} ic={c.kind === 'sometimes' ? 'heart' : 'target'} onClick={() => open('goal', { t: 'cat', id: c.id })} right={<span className="r"><b>{f(c.amt)}</b><small>{c.real ? 'your average' : '/month'}</small></span>}>
        <span className="tx">{c.name}<small>{c.kind === 'sometimes' ? 'Sometimes · set aside monthly' : c.note || 'Every month'}{c.over ? ' · changed this month' : ''}</small>
          {p != null && <span className="chips2"><em className={'chip ' + (p < 0 ? 'warn' : 'ok')}>{p < 0 ? `Pot over by ${f(-p)}` : `Pot: ${f(p)} available`}</em></span>}</span></Row>; })}
      {!V.cat.length && <Empty ic="target">Family support, social (weddings, funerals), entertainment… Every-month or sometimes.</Empty>}
    </Card>
  </>;
}

const Foot = ({ onDel, delText = 'Delete', save, ok = true, saveText = 'Save' }) => <>{onDel && <button className="danger" onClick={onDel}><I n="trash" s={18} />{delText}</button>}<button disabled={!ok} onClick={save}>{saveText}</button></>;

export function IncomeSheet({ E, V, m, ym, setM, put, del, close, toast, me, item }) {
  const sal = item.salaryId && E.salaries.find(s => s.id === item.salaryId);
  const inc = item.incomeId && m.incomes.find(i => i.id === item.incomeId);
  const cur = sal && V.inc.sal.find(s => s.id === sal.id);
  const [name, setName] = useState(sal?.name ?? inc?.source ?? (item.salary ? 'Salary' : ''));
  const [owner, setOwner] = useState(sal?.owner ?? inc?.owner ?? me.role);
  const [amount, setAmount] = useState(cur?.per ?? inc?.amount ?? null);
  const [isSal, setIsSal] = useState(!!sal || !!item.salary);
  const [cal, setCal] = useState(sal?.cal || 'gc');
  const [payDay, setPayDay] = useState(sal?.payDay ?? 30);
  const [start, setStart] = useState(sal?.start ?? ym);
  const [scope, setScope] = useState('on');
  const changed = sal && amount !== cur.per;
  const pd = Math.min(payDay, cal === 'ec' ? 30 : 31);
  const preview = [0, 1, 2].map(i => shift(ym, i)).map(y => ({ y, d: payDates({ payDay: pd, cal }, y) }));
  const save = () => {
    if (sal) {
      const s = { ...sal }; delete s.id;
      Object.assign(s, { name, owner, payDay: pd, cal });
      let msal = m.sal;
      if (changed) {
        if (scope === 'once') msal = { ...m.sal, [sal.id]: amount * cur.dates.length };
        else { if (ym <= (s.start || ym)) s.amount = amount; else s.changes = { ...(s.changes || {}), [ym]: amount }; const { [sal.id]: _, ...rest } = m.sal; msal = rest; }
      }
      put('salary', sal.id, s); if (msal !== m.sal) setM({ sal: msal });
      toast(changed && scope === 'on' ? `Salary updated from ${label(ym)} on` : 'Saved');
    } else if (isSal) {
      put('salary', uid(), { name, owner, amount, payDay: pd, cal, start });
      if (inc) setM({ incomes: m.incomes.filter(i => i.id !== inc.id) });
      toast(`${name} repeats on the ${payText({ payDay: pd, cal })}`);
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
    <Field label={isSal ? 'Amount per payday' : 'Amount'}><Money value={amount} onChange={setAmount} /></Field>
    {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
    {!sal && <Toggle ic="repeat" on={isSal} onChange={setIsSal} title="This is a salary" sub="Comes every month on its pay day, so you don't add it again" />}
    {isSal && <>
      <Field label="Paid by which calendar?"><Seg value={cal} onChange={setCal} options={[['gc', 'Gregorian (Dec, Jan…)'], ['ec', 'Ethiopian (Hidar, Tahsas…)']]} /></Field>
      <Field label={cal === 'ec' ? 'Pay day of the Ethiopian month' : 'Pay day'}><DayGrid value={pd} onChange={setPayDay} max={cal === 'ec' ? 30 : 31} /></Field>
      <div className="calc"><b>Next paydays:</b> {preview.map(({ y, d }) => d.map(x => cal === 'ec' ? `${x.g.d ? new Date(x.g.y, x.g.m - 1, x.g.d).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : ''} (${ecLabel(x.ec)})${x.early ? ` for ${short(y)}` : ''}` : gDate(y, x.day)).join(' & ')).join(' · ')}
        {cal === 'ec' && <small>The Gregorian date moves a few days each month because Ethiopian months are 30 days and Pagume isn't paid. When a payday lands on the last day of a month, it's counted for the next month, so every month gets one salary.</small>}</div>
      {!sal && <Field label="First month"><MonthPick value={start} onChange={setStart} /></Field>}
    </>}
  </Sheet>;
}

export function GrocerySheet({ E, m, setM, put, del, close, g }) {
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

export function LoanSheet({ E, V, ym, put, del, close, toast, l }) {
  const [name, setName] = useState(l?.name || '');
  const [mode, setMode] = useState(l?.mode || 'equal');
  const [total, setTotal] = useState(l?.total ?? null);
  const [months, setMonths] = useState(l?.months ?? null);
  const [start, setStart] = useState(l?.start || ym);
  const [plan, setPlan] = useState(() => l ? loanPlan(l).map(Math.round) : []);
  const [after, setAfter] = useState(l ? l.after || '' : E.savings[0]?.id || '');
  const n = Math.max(0, Math.min(120, Math.round(months || 0)));
  const rows = Array.from({ length: n }, (_, i) => plan[i] ?? (total && n ? Math.round(total / n) : null));
  const sched = mode === 'custom' ? rows : Array.from({ length: n }, () => (total && n ? total / n : 0));
  const tot = mode === 'custom' ? sum(rows) : total || 0;
  const last = sched.at(-1) || 0, share = V.net > 0 ? last / V.net * 100 : 0;
  const setRow = (i, v) => setPlan(p => { const a = [...rows]; a[i] = v; return a; });
  const opts = [...E.savings.map(s => ({ v: s.id, l: s.name, sub: 'Savings goal', ic: 'bank' })), { v: '', l: 'Keep it as free money', ic: 'wallet' }];
  const save = () => { put('loan', l?.id || uid(), { name: name.trim(), mode, total: tot, months: n, start, after, plan: mode === 'custom' ? rows.map(x => x || 0) : null }); toast(after ? `When it's paid off, ${f(last)}/mo goes to savings` : 'Saved'); close(); };
  return <Sheet open title={l ? 'Edit loan' : 'Add loan'} onClose={close} foot={<Foot onDel={l ? () => { del('loan', l.id); close(); } : null} save={save} ok={name.trim() && tot > 0 && n >= 1} />}>
    <Field label="Loan name"><Text value={name} onChange={setName} placeholder="e.g. Car, Phone, Family loan" icon="receipt" /></Field>
    <Field label="How do you pay it back?"><Seg value={mode} onChange={v => { if (v === 'custom' && !plan.length) setPlan(rows); setMode(v); }} options={[['equal', 'Same every month'], ['custom', 'I set each month']]} /></Field>
    <div className="two">
      {mode === 'equal' ? <Field label="Total to pay"><Money value={total} onChange={setTotal} /></Field> : <Field label="Total" hint="Adds up your months"><div className="inp ro"><b>{f(tot)}</b><span className="sfx">ETB</span></div></Field>}
      <Field label="Months"><Money plain value={months} onChange={setMonths} suffix="months" placeholder="3" /></Field>
    </div>
    <Field label="First payment month"><MonthPick value={start} onChange={setStart} /></Field>
    {mode === 'custom' && n > 0 && <Field label="Payment each month">
      <div className="sched">{rows.map((v, i) => <div key={i} className="schr"><span>{short(shift(start, i))}</span><Money value={v} onChange={x => setRow(i, x)} /></div>)}</div>
      <button type="button" className="lnk in" onClick={() => setPlan(Array.from({ length: n }, () => rows[0] || 0))}>Use {f(rows[0] || 0)} for every month</button>
    </Field>}
    {tot > 0 && n > 0 && <div className="calc">{mode === 'equal' ? <><b>{f(tot / n)} ETB</b>/month · </> : <>From <b>{f(Math.min(...sched))}</b> to <b>{f(Math.max(...sched))}</b> a month · </>}last payment {label(shift(start, n - 1))}</div>}
    <Field label="When it's paid off, move the payment to" hint={after ? `From ${n ? label(shift(start, n)) : '…'} this saving grows by the same share of your pay the last payment took${share ? ` (${share.toFixed(1)}%)` : ''}. You can change any month.` : 'The money shows up as "left over".'}>
      <Select value={after} options={opts} onChange={setAfter} />
    </Field>
  </Sheet>;
}

export function EqubSheet({ E, ym, put, del, close, toast, q }) {
  const [name, setName] = useState(q?.name || '');
  const [amount, setAmount] = useState(q?.amount ?? null);
  const [freq, setFreq] = useState(q?.freq || 'monthly');
  const [members, setMembers] = useState(q?.members ?? null);
  const [start, setStart] = useState(q?.start || ym);
  const [turn, setTurn] = useState(q?.turn || '');
  const [to, setTo] = useState(q ? q.to || '' : E.savings[0]?.id || '');
  const d = { amount: amount || 0, freq, members: Math.round(members || 0), start };
  const ok = name.trim() && amount > 0 && d.members >= 2;
  const end = ok ? equbEnd(d) : null, bad = turn && end && (turn < start || turn > end);
  const opts = [...E.savings.map(s => ({ v: s.id, l: s.name, sub: 'Savings goal', ic: 'bank' })), { v: '', l: 'Spend / decide later', sub: 'Counted as left over that month', ic: 'wallet' }];
  const save = () => { put('equb', q?.id || uid(), { name: name.trim(), ...d, turn, to }); toast(turn ? `Payout of ${f(equbPot(d))} planned for ${label(turn)}` : 'Saved'); close(); };
  return <Sheet open title={q ? 'Edit equb' : 'Add equb'} onClose={close} foot={<Foot onDel={q ? () => { del('equb', q.id); close(); } : null} save={save} ok={ok && !bad} />}>
    <Field label="Name"><Text value={name} onChange={setName} placeholder="e.g. Office equb" icon="coins" /></Field>
    <Field label="How often do you pay?"><Seg value={freq} onChange={setFreq} options={[['monthly', 'Every month'], ['weekly', 'Every week']]} /></Field>
    <div className="two">
      <Field label={freq === 'weekly' ? 'Each week' : 'Each month'}><Money value={amount} onChange={setAmount} /></Field>
      <Field label="Members"><Money plain value={members} onChange={setMembers} suffix="people" placeholder="10" /></Field>
    </div>
    <Field label="First round"><MonthPick value={start} onChange={setStart} /></Field>
    {ok && <div className="calc">About <b>{f(equbMonthly(d))} ETB</b> a month for {equbMonths(d)} months (until {label(end)}). The pot is <b>{f(equbPot(d))} ETB</b>.</div>}
    <Field label="Our turn to collect" error={bad ? `Pick a month between ${short(start)} and ${short(end)}` : null} hint="If you don't know yet, leave it and add it when the lots are drawn."><MonthPick value={turn} onChange={setTurn} /></Field>
    <Field label="The payout goes to"><Select value={to} options={opts} onChange={setTo} /></Field>
  </Sheet>;
}

export function GoalSheet({ E, V, m, ym, setM, put, del, close, toast, t, id }) {
  const isS = t === 'saving';
  const doc = id && E.list(t).find(x => x.id === id);
  const cur = id && (isS ? V.sav : V.cat).find(x => x.id === id);
  const [name, setName] = useState(doc?.name || '');
  const [note, setNote] = useState(doc?.note || '');
  const [kind, setKind] = useState(doc?.kind || 'monthly');
  const [amount, setAmount] = useState(cur ? (cur.real ? cur.plan : cur.amt) : null);
  const [scope, setScope] = useState('on');
  const [bal, setBal] = useState(doc?.balance ?? null);
  const [rate, setRate] = useState(doc?.rate ?? null);
  const [target, setTarget] = useState(doc?.target ?? null);
  const [emg, setEmg] = useState(doc?.emergency || 0);
  const base = cur ? (cur.real ? cur.plan : cur.amt) : null;
  const changed = doc && amount !== base;
  const fld = isS ? 'savings' : 'cats';
  const ess = V.essentials, emgT = Math.round(emg * E.view(E.now).essentials / 1000) * 1000;
  const save = () => {
    const d = { ...(doc || {}), name: name.trim(), note }; delete d.id;
    if (isS) { if (bal !== (doc?.balance ?? null)) { d.balance = bal || 0; d.balanceAt = E.now; } d.rate = rate || 0; d.target = emg ? 0 : target || 0; d.emergency = emg; }
    else { d.kind = kind; if (!d.since) d.since = E.now; }
    const k = id || uid();
    let over = m[fld];
    if (!doc) d.amount = amount || 0;
    else if (changed) {
      if (scope === 'once') over = { ...over, [k]: amount || 0 };
      else {
        // the new number already includes money from loans paid off so far; later loans still get added on top
        d.changes = { ...(d.changes || {}), [ym]: amount || 0 };
        const { [k]: _, ...rest } = over; over = rest;
      }
    }
    put(t, k, d); if (over !== m[fld]) setM({ [fld]: over });
    toast(changed && scope === 'on' ? `Updated from ${label(ym)} on` : 'Saved'); close();
  };
  const p = !isS && doc && kind === 'sometimes' ? E.pot(doc, ym) : null;
  return <Sheet open title={(doc ? 'Edit ' : 'Add ') + (isS ? 'savings goal' : 'spending category')} onClose={close} foot={<Foot onDel={doc ? () => { del(t, id); close(); } : null} save={save} ok={name.trim()} />}>
    <Field label="Name"><Text value={name} onChange={setName} placeholder={isS ? 'e.g. Emergency fund, House' : 'e.g. Social, Entertainment, Family'} icon={isS ? 'bank' : 'target'} /></Field>
    {!isS && <Field label="How often does it happen?"><Seg value={kind} onChange={setKind} options={[['monthly', 'Every month'], ['sometimes', 'Sometimes']]} /></Field>}
    {!isS && kind === 'sometimes' && <div className="calc">Set aside a small amount every month. What you don't use stays in this category's pot, so the money is ready for the month a wedding, funeral or outing comes. Log what you really spend in Spend.</div>}
    <Field label={!isS && kind === 'sometimes' ? 'Set aside each month' : doc ? `Monthly amount in ${label(ym)}` : 'Monthly amount'} hint={cur?.real ? `Future months use your real average (${f(cur.amt)}) from the spending log.` : null}><Money value={amount} onChange={setAmount} /></Field>
    {p != null && <div className={'calc ' + (p < 0 ? '' : 'ok')}>Pot now: <b>{f(p)} ETB</b>{p < 0 ? ' (you spent more than you set aside, consider raising the monthly amount)' : ' available'}</div>}
    {cur?.freed?.length > 0 && <div className="calc ok"><I n="plus" s={16} />Includes {cur.freed.map(x => `${f(x.amt)} from ${x.loan.name}`).join(', ')} (paid off)</div>}
    {cur?.over && <button className="lnk in" onClick={() => { const { [id]: _, ...rest } = m[fld]; setM({ [fld]: rest }); close(); }}>Changed this month. Undo and use the usual amount</button>}
    {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
    {isS && <>
      <div className="two">
        <Field label="Saved so far" hint="Balance today"><Money value={bal} onChange={setBal} /></Field>
        <Field label="Interest" hint="Bank's yearly rate"><Money plain value={rate} onChange={setRate} suffix="%/yr" placeholder="e.g. 7" /></Field>
      </div>
      <Toggle ic="shield" on={emg > 0} onChange={v => setEmg(v ? 3 : 0)} title="This is our emergency fund" sub="Target = months of your real costs, updated as costs change" />
      {emg > 0 ? <>
        <Field label="Cover how many months?"><Seg value={emg} onChange={setEmg} options={[[3, '3 months'], [6, '6 months'], [12, '12 months']]} /></Field>
        <div className="calc ok">{emg} × {f(ess)} ETB monthly costs (no savings) = <b>{f(emgT)} ETB</b> target</div>
      </> : <Field label="Target (optional)" hint="We'll estimate when you reach it."><Money value={target} onChange={setTarget} /></Field>}
    </>}
    <Field label={isS ? 'Bank / where it goes' : 'Note'}><Text value={note} onChange={setNote} placeholder={isS ? 'e.g. CBE, Awash' : 'Optional'} icon="note" /></Field>
  </Sheet>;
}
