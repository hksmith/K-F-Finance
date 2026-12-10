import { useState } from 'react';
import { uid } from './store';
import { f, sum, daysIn, todayISO, label, p2 } from './calc';
import { toEc, ecLabel } from './ethiopian';
import { I, Badge, Card, Row, Empty, Field, Text, Money, Seg, Chips, DateTime, Sheet } from './ui';
import { FI } from './budget';

const pc = (a, b) => (b > 0 ? a / b * 100 : 0);
const dayTitle = iso => {
  const t = todayISO(), y = new Date(); y.setDate(y.getDate() - 1);
  const yd = `${y.getFullYear()}-${p2(y.getMonth() + 1)}-${p2(y.getDate())}`;
  const d = new Date(iso + 'T12:00'), e = toEc(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const g = d.toLocaleDateString('en', { weekday: 'long', month: 'short', day: 'numeric' });
  return { main: iso === t ? 'Today' : iso === yd ? 'Yesterday' : g, sub: (iso === t || iso === yd ? g + ' · ' : '') + ecLabel(e, true) };
};
const iconOf = (k, E) => FI[k] || (k.startsWith('cat:') ? (E.cats.find(c => 'cat:' + c.id === k)?.kind === 'sometimes' ? 'heart' : 'target') : 'receipt');

export function Spend({ E, V, ym, open, put, me, toast }) {
  const list = E.spendByMonth[ym] || [];
  const t = todayISO(), isNow = ym === E.now;
  const today = list.filter(s => s.date === t);
  const act = E.actual(ym);
  // used = logged in Spend, or the amount marked paid/used in Budget if more (same number everywhere)
  const buckets = E.buckets(ym).map(b => ({ ...b, act: E.usedOf(b.key, ym), marked: !!V.m.paid[b.key] })).filter(b => b.act > 0 || (b.plan > 0 && b.key !== 'Rent'));
  const total = E.spentIn(ym), plan = sum(buckets, b => b.plan);
  const day = isNow ? new Date().getDate() : daysIn(ym), dim = daysIn(ym);
  const pace = isNow && day > 2 ? total / day * dim : null;
  const days = [...new Set(list.map(s => s.date))];
  const noneToday = today.some(s => s.amount === 0);
  return <>
    {isNow && <section className="today">
      <div className="cardhd"><span><h3>{dayTitle(t).main}</h3><small>{dayTitle(t).sub}</small></span><b className="big">{f(sum(today, s => s.amount))}<em> ETB</em></b></div>
      {today.filter(s => s.amount > 0).map(s => <SpendRow key={s.id} s={s} E={E} open={open} />)}
      {!today.length && <p className="hint">End of the day? Add everything you both spent today. It takes a minute and makes the forecast real.</p>}
      {noneToday && <p className="hint ok"><I n="check" s={16} />Marked as a no-spend day.</p>}
      <div className="row2">
        <button onClick={() => open('spend', null)}><I n="plus" s={18} />Add spending</button>
        {!today.length && <button className="alt" onClick={() => { put('spend', uid(), { date: t, amount: 0, bucket: 'none', by: me.role, at: Date.now() }); toast('Nice, a no-spend day'); }}>Spent nothing</button>}
      </div>
    </section>}

    <Card title={`Spent in ${label(ym).split(' ')[0]}`} action={<span className="muted">{f(total)} of {f(plan)}</span>}>
      <div className="meter one"><i className={total > plan ? 'bad' : ''} style={{ width: Math.min(100, pc(total, plan)) + '%' }} /></div>
      {pace != null && <p className={'hint ' + (pace > plan ? 'warn' : 'ok')}><I n="trend" s={16} />Day {day} of {dim}. At this pace you'll spend about <b>{f(pace)} ETB</b> this month{pace > plan ? `, ${f(pace - plan)} over plan.` : ', within plan.'}</p>}
      {buckets.length ? buckets.sort((a, b) => b.act - a.act || b.plan - a.plan).map(b => { const over = b.plan > 0 && b.act > b.plan; return <div className="it" key={b.key}><Badge n={iconOf(b.key, E)} tone={over ? 'bad' : ''} />
        <div className="gr"><div className="l"><span>{b.label}{b.marked && <em className="mk"> ✓ {b.key.startsWith('cat:') ? 'used' : 'paid'}</em>}</span><b className={over ? 'neg' : ''}>{f(b.act)}<small className="of"> / {b.plan ? f(b.plan) : 'no plan'}</small></b></div>
          <div className="bar"><i className={over ? 'bad' : ''} style={{ width: Math.min(100, b.plan ? pc(b.act, b.plan) : b.act ? 100 : 0) + '%' }} /></div>
          {b.key.startsWith('cat:') && (() => { const cm = E.catMonth(E.cats.find(c => 'cat:' + c.id === b.key), ym); return cm.carry ? <small className="pot">{cm.carry > 0 ? '+' : '−'}{f(Math.abs(cm.carry))} from last month · {f(cm.left)} left</small> : null; })()}</div></div>; })
        : <Empty ic="pie">Set up your costs and categories in Budget to compare.</Empty>}
    </Card>

    <Card title="Log">
      {days.length ? days.map(d => { const items = list.filter(s => s.date === d); const tt = dayTitle(d); return <div key={d} className="dayg">
        <div className="dayh"><span>{tt.main}<small>{tt.sub}</small></span><b>{items.every(s => !s.amount) ? 'No spend' : f(sum(items, s => s.amount))}</b></div>
        {items.filter(s => s.amount > 0).map(s => <SpendRow key={s.id} s={s} E={E} open={open} />)}</div>; })
        : <Empty ic="receipt">Nothing logged in {label(ym)} yet.</Empty>}
    </Card>
  </>;
}

const SpendRow = ({ s, E, open }) => <Row ic={iconOf(s.bucket, E)} onClick={() => open('spend', s)} right={<b>{f(s.amount)}</b>}>
  <span className="tx">{s.note || E.bucketLabel(s.bucket)}<small>{s.note ? E.bucketLabel(s.bucket) + ' · ' : ''}{s.by}{s.gid ? ' · from the list' : ''}</small></span></Row>;

export function SpendSheet({ E, put, del, close, toast, me, s, preset }) {
  const [amount, setAmount] = useState(s?.amount ?? null);
  const [date, setDate] = useState(s?.date || todayISO());
  const [bucket, setBucket] = useState(() => { const b = s?.bucket || preset || localStorage.getItem('kf_lastb') || 'Asbeza'; return b === 'Groceries' ? 'Asbeza' : b; });
  const [note, setNote] = useState(s?.note || '');
  const [by, setBy] = useState(s?.by || me.role);
  const [k, setK] = useState(0);
  const bs = E.buckets(date.slice(0, 7));
  const lab = Object.fromEntries(bs.map(b => [b.key, b.label]));
  const d = new Date(date + 'T12:00'), ec = toEc(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const save = more => {
    put('spend', s?.id || uid(), { date, amount, bucket, note: note.trim(), by, at: s?.at || Date.now() });
    localStorage.setItem('kf_lastb', bucket);
    if (more) { toast(`Saved ${f(amount)} · add the next one`); setAmount(null); setNote(''); setK(k + 1); } else close();
  };
  return <Sheet open title={s ? 'Edit spending' : 'Add spending'} onClose={close}
    foot={<>{s ? <button className="danger" onClick={() => { del('spend', s.id); close(); }}><I n="trash" s={18} />Delete</button> : <button className="alt" disabled={!(amount > 0)} onClick={() => save(true)}>Save + next</button>}<button disabled={!(amount > 0)} onClick={() => save(false)}>Save</button></>}>
    <Field label="How much?"><Money key={k} value={amount} onChange={setAmount} autoFocus={!s} /></Field>
    <Field label="What for?"><Chips value={lab[bucket] || 'Other'} options={bs.map(b => b.label)} onChange={l => setBucket(bs.find(b => b.label === l).key)} /></Field>
    <Field label="Note (optional)" hint="e.g. 'Wedding gift', 'Movie + popcorn', 'Bought meat to cook at home'. What it was FOR decides the category, not what you bought."><Text key={k} value={note} onChange={setNote} placeholder="What was it?" icon="note" /></Field>
    <div className="two">
      <Field label="Who spent it"><Seg value={by} onChange={setBy} options={['Kal', 'Fom']} /></Field>
      <Field label="Day"><DateTime dateOnly value={date} onChange={v => v && setDate(v)} sub={ecLabel(ec)} /></Field>
    </div>
  </Sheet>;
}
