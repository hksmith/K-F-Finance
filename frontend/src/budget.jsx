import { useState } from 'react';
import { uid } from './store';
import { FIXED, BILLS, UNITS, PRICEY, onceSrcs, onceFromLeft, onceCovered, gt, gStatus, buysOf, buyAmt, todayISO, p2, skind, sOn, afterList, fundList, f, idx, shift, label, short, ord, daysIn, atMonth, sum, payDates, payText, loanPlan, loanTotal, paidBy, equbMonthly, equbMonths, equbEnd, equbPot, equbOn } from './calc';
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
        right={<span className="r"><b>{f(s.amt)}</b>{s.amt !== s.usual ? <small>usually {f(s.usual)}</small> : s.dates.length > 1 ? <small>{s.dates.length} paydays</small> : null}</span>}>
        <span className="tx">{s.name}<span className="chips2"><em className="chip">{s.owner}</em>
          {s.payDay && s.dates.map((d, i) => <em key={i} className="chip"><I n="calendar" s={12} />{s.cal === 'ec' ? `${ecLabel(d.ec)} · ${d.early ? gDate(`${d.g.y}-${d.g.m}`, d.g.d) + ', early' : gDate(ym, d.day)}` : ord(d.day)}</em>)}
          {s.payDay && !s.dates.length && <em className="chip warn">No pay day falls in {short(ym)}</em>}
          {s.adj.map(a => <em key={a.id} className={'chip ' + (a.delta < 0 ? 'warn' : 'ok')}>{a.label} {a.delta < 0 ? '−' : '+'}{f(Math.abs(a.delta))}</em>)}
          {s.note && s.since === ym && <em className="chip ok">{s.note}</em>}
          {ym <= E.now && s.payDay && s.dates.some(d => d.day) && <em className={'chip ' + (s.got ? 'ok' : '')} role="button" onClick={e => { e.stopPropagation(); setM({ got: { ...m.got, [s.id]: !s.got } }); }}>{s.got ? <><I n="check" s={12} />Received</> : 'Mark received'}</em>}</span></span>
      </Row>)}
      {!V.inc.sal.length && <Empty ic="repeat">Add your salaries once. They repeat every month on their pay day.</Empty>}
    </Card>
    {V.eqIn.length > 0 && <Card title="Equb payout this month">{V.eqIn.map(q => { const s = E.savings.find(x => x.id === q.to); return <Row key={q.id} ic="coins" tone="g" right={<b className="g">+{f(q.pot)}</b>}><span className="tx">{q.name}<small>{s ? `Goes to ${s.name}` : 'Free to spend or save. Counted in "left over".'}</small></span></Row>; })}</Card>}
    <Card title="Other income this month" action={<button className="lnk" onClick={() => open('income', { salary: false })}><I n="plus" s={16} />Add</button>}>
      {m.incomes.map(i => <Row key={i.id} ic="wallet" onClick={() => open('income', { incomeId: i.id })} right={<b>{f(i.amount)}</b>}>
        <span className="tx">{i.source}<span className="chips2"><em className="chip">{i.owner}</em>{E.onces.filter(o => o.ym === ym).flatMap(o => onceSrcs(o).filter(x => x.type === 'inc' && x.incId === i.id).map(x => <em key={o.id} className="chip warn">{f(x.amt)} for {o.name}</em>))}{!i.once && <em className="chip warn">Repeats (old entry) · tap to make it a salary</em>}</span></span></Row>)}
      {!m.incomes.length && <Empty ic="wallet">Bonuses, gifts, side jobs. These count for this month only.</Empty>}
    </Card>
    <div className="totbar"><span>Total income</span><b>{f(V.total)} ETB</b></div>
  </>;
}

// ---------------- Costs ----------------
function Costs(c) {
  const { E, V, m, ym, setM, put, open } = c;
  const [sort, setSort] = useState(false);
  const items = m.groceries || [];
  const A = E.asbeza(ym), { budget, left, after, onList, fromList, other } = A;
  // Move an item up/down; usual items remember the order for next months
  const move = (i, d) => {
    const j = i + d; if (j < 0 || j >= items.length) return;
    const list = [...items]; [list[i], list[j]] = [list[j], list[i]];
    setM({ groceries: list });
    list.forEach((g, k) => { const t = g.tpl && E.tpl.find(x => x.id === g.tpl); if (t && t.ord !== k) { const { id, ...d2 } = t; put('grocerytpl', id, { ...d2, ord: k }); } });
  };
  const hiddenBills = BILLS.filter(k => E.hidden.has(k));
  return <>
    <Card title="Asbeza" action={items.length > 1 ? <button className="lnk" onClick={() => setSort(!sort)}>{sort ? <><I n="check" s={16} />Done</> : <><I n="up" s={16} />Reorder</>}</button> : <span className="muted">{A.done}/{A.total} bought</span>}>
      <div className="asb">
        <div className="asbtop">
          <span><small>Left from the budget</small><b className={left < 0 ? 'neg' : ''}>{f(left)} <em>ETB</em></b></span>
          <span className="asbb"><small>Monthly budget</small><Amount v={m.fixed.Asbeza} on={v => setM({ fixed: { ...m.fixed, Asbeza: v } })} /></span>
        </div>
        {budget > 0 ? <>
          <div className="meter" aria-hidden="true"><i style={{ width: Math.min(100, fromList / budget * 100) + '%' }} /><i className="o" style={{ width: Math.min(100, other / budget * 100) + '%' }} /><i className="l" style={{ width: Math.min(100, Math.max(0, Math.min(onList, left)) / budget * 100) + '%' }} /></div>
          <div className="legend"><span><i className="dotc a" />Bought {f(fromList)}</span>{other > 0 && <span><i className="dotc o" />Other asbeza {f(other)}</span>}<span><i className="dotc l" />Still to buy {f(onList)}</span></div>
          {onList > 0 && <p className={'hint ' + (after < 0 ? 'warn' : 'ok')}><I n={after < 0 ? 'trend' : 'check'} s={16} />{after < 0 ? `What's still to buy costs about ${f(onList)}, which is ${f(-after)} more than what's left.` : `After buying the rest you'll still have about ${f(after)} ETB.`}</p>}
        </> : <p className="hint warn"><I n="bag" s={16} />Set a monthly budget above. Until then the plan uses your list total ({f(V.groc)} ETB).</p>}
      </div>
      {!m.groceries && E.tpl.length > 0 && <button className="wide alt" onClick={() => setM({ groceries: E.tpl.map(t => ({ id: uid(), name: t.name, qty: t.qty || 1, unit: t.unit || 'pcs', price: E.priceAt(t.name, t.price, ym), tpl: t.id, checked: false })) })}><I n="refresh" s={18} />Load usual items ({E.tpl.length})</button>}
      {A.st.map(({ g, got, want, rest, done, part, spent, bs, closed, under, restCost }, i) => sort
        ? <div className="it" key={g.id}><Badge n="bag" tone="mute" /><span className="tx">{g.name}<small>{g.unit === 'birr' ? 'Fixed amount' : `${want} ${g.unit}`}</small></span>
            <span className="mv"><button type="button" className="ic" aria-label={'Move ' + g.name + ' up'} disabled={i === 0} onClick={() => move(i, -1)}><I n="up" s={18} /></button><button type="button" className="ic" aria-label={'Move ' + g.name + ' down'} disabled={i === items.length - 1} onClick={() => move(i, 1)}><I n="down" s={18} /></button></span></div>
        : <Row key={g.id} onClick={() => open('grocery', g)} right={<span className="r"><b className={done ? 'muted' : ''}>{f(bs.length ? spent : gt(g))}</b>{part && <small>+{f(restCost)} to go</small>}</span>}>
          <Ck on={done} part={part} fn={() => open('buy', g)} label={'Bought ' + g.name} />
          <span className={'tx' + (done ? ' done' : '')}>{g.name}<small>{g.unit === 'birr'
            ? (part ? `Paid ${f(got)} of ${f(want)} · ${f(rest)} left` : done ? (closed && under > 0 ? `Paid ${f(got)} · ${f(under)} less than planned` : `Paid ${f(got)}`) : 'Fixed amount')
            : part ? `${got} of ${want} ${g.unit} bought · ${rest} ${g.unit} left` : done ? (closed && under > 0 ? `${got} of ${want} ${g.unit} · finished` : `${got} ${g.unit} bought${bs.length > 1 ? ` in ${bs.length} buys` : ''}`) : `${want} ${g.unit} × ${f(g.price)} ETB`}{g.tpl ? ' · usual' : ''}</small></span>
        </Row>)}
      {!items.length && !E.tpl.length && <Empty ic="bag">Add what you buy for the house. Tick an item when you buy it (all or part) and it comes off the budget.</Empty>}
      {!sort && <button className="wide ghost" onClick={() => open('grocery', null)}><I n="plus" s={18} />Add item</button>}
    </Card>
    <Card title="Bills & fixed costs" action={paidHead(V, k => E.bills.some(b => b.key === k), ym, E) || <span className="muted">{f(sum(E.bills, b => m.fixed[b.key]))} ETB</span>}>
      {E.bills.map(b => <Row ic={FI[b.key] || 'receipt'} tone={m.paid[b.key] ? 'g' : ''} key={b.key} onClick={() => open('bill', b)} right={<Amount v={m.fixed[b.key]} on={v => setM({ fixed: { ...m.fixed, [b.key]: v } })} />}><span className="tx bill">{b.name}{b.pricey && <small>Follows prices</small>}{(m.fixed[b.key] || 0) > 0 && <span className="chips2"><PaidChip k={b.key} m={m} ym={ym} setM={setM} E={E} plan={m.fixed[b.key]} open={open} name={b.name} /></span>}</span></Row>)}
      <button className="wide ghost" onClick={() => open('bill', null)}><I n="plus" s={18} />Add a bill</button>
      {hiddenBills.length > 0 && <small className="foot">Removed: {hiddenBills.join(', ')}. <button className="lnk in" onClick={() => put('setting', 'main', { ...E.settings, hiddenBills: [] })}>Bring back</button></small>}
    </Card>
    <Card title="One-time costs" action={<button className="lnk" onClick={() => open('once', null)}><I n="plus" s={16} />Add</button>}>
      {V.oc.map(o => { const sv = id => E.savings.find(x => x.id === id)?.name || 'a saving';
        const incName = id => m.incomes.find(i => i.id === id)?.source;
        const rest = Math.max(0, o.amount - sum(onceSrcs(o), x => x.amt));
        const parts = [...onceSrcs(o).map(x => `${f(x.amt)} ${x.type === 'saving' ? 'from ' + sv(x.from) : x.type === 'inc' ? 'from ' + (incName(x.incId) || x.label || 'income') : 'from ' + (x.label || (x.type === 'income' ? 'extra money' : 'other money'))}`), ...(rest > 0 ? [`${f(rest)} from left over`] : [])];
        return <Row key={o.id} ic="heart" tone={m.paid['once:' + o.id] ? 'g' : ''} onClick={() => open('once', o)} right={<b>{f(o.amount)}</b>}>
          <span className="tx">{o.name}<small className="wrap">{parts.join(' · ')}</small><span className="chips2"><PaidChip k={'once:' + o.id} m={m} ym={ym} setM={setM} E={E} /></span></span></Row>; })}
      {!V.oc.length && <Empty ic="heart">Birthday, wedding gift, a repair… A cost that happens once. You choose where the money comes from.</Empty>}
      {(() => { const next = E.onces.filter(o => o.ym > ym).slice(0, 3); return next.length > 0 && <small className="foot">Coming up: {next.map(o => `${o.name} (${short(o.ym)}, ${f(o.amount)})`).join(' · ')}</small>; })()}
    </Card>
    <Card title="Loans" action={paidHead(V, k => k.startsWith('loan:'), ym, E)}>
      {E.loans.filter(l => idx(ym) < E.loanEnd(l)).map(l => {
        const k = idx(ym) - idx(l.start) + 1, on = k >= 1 && k <= l.months, fin = k > l.months, tot = loanTotal(l), mp = loanPlan(l)[k - 1] || 0, to = E.savings.find(s => s.id === l.after);
        return <div key={l.id}><Row ic="receipt" tone={fin ? 'g' : ''} onClick={() => open('loan', l)} right={<b className={fin || !on ? 'muted' : ''}>{on ? f(mp) : fin ? 'Done' : '–'}</b>}>
          <span className={'tx' + (fin ? ' done2' : '')}>{l.name}<small>{on ? `Month ${k} of ${l.months} · ${f(tot - paidBy(l, ym))} left` : fin ? 'Paid off' : `Starts ${label(l.start)}`}{l.mode === 'custom' ? ' · own schedule' : ''}</small>{on && <span className="chips2"><PaidChip k={'loan:' + l.id} m={m} ym={ym} setM={setM} E={E} /></span>}</span></Row>
          {on && <div className="bar lbar"><i style={{ width: pc(paidBy(l, ym), tot) + '%' }} /></div>}</div>;
      })}
      {!E.loans.some(l => idx(ym) < E.loanEnd(l)) && <Empty ic="receipt">{E.loans.length ? `No loan payments in ${label(ym)}. Paid-off loans are hidden.` : 'No loans. Nice.'}</Empty>}
      <button className="wide ghost" onClick={() => open('loan', null)}><I n="plus" s={18} />Add loan</button>
    </Card>
  </>;
}

// ---------------- Savings, equb, categories ----------------
function SavingRow({ E, s, ym, open, m, setM }) {
  const bal = E.balance(s, ym), tgt = E.target(s), eta = E.goalETA(s);
  const st = s.status === 'planned' ? `Starts ${label(s.start)}` : s.status === 'done' ? (s.end ? `Done in ${label(s.end)}` : 'Stopped') : null;
  return <div>
    <Row ic={s.kind === 'short' ? 'calendar' : 'bank'} tone={s.on ? 'g' : 'mute'} onClick={() => open('goal', { t: 'saving', id: s.id })} right={<span className="r"><b className={s.on ? '' : 'muted'}>{s.on ? f(s.amt) : '–'}</b>{s.on && <small>/month</small>}</span>}>
      <span className={'tx' + (s.status === 'done' ? ' done2' : '')}>{s.name}<small className="wrap">{st || `${f(bal)} ETB by end of ${short(ym)}${s.end ? ` · until ${short(s.end)}` : ''}${s.rate ? ` · ${s.rate}%/yr` : ''}${s.over ? ' · changed this month' : ''}`}</small>
        <span className="chips2">{s.on && s.amt > 0 && <PaidChip k={'sav:' + s.id} m={m} ym={ym} setM={setM} E={E} word="saved" />}{ym <= E.now && <em className="chip" role="button" onClick={e => { e.stopPropagation(); open('use', { sid: s.id }); }}><I n="minus" s={12} />Use money</em>}{E.usesOf(s.id, ym).map(u => <em key={u.id} className="chip warn">−{f(u.amt)}{u.note ? ' ' + u.note : ' used'}</em>)}{E.withdrawals(s.id, ym).map((x, i) => <em key={'w' + i} className="chip warn"><I n="minus" s={12} />{f(x.amt)} for {x.once.name}</em>)}{s.freed.map((x, i) => <em key={i} className="chip ok"><I n="plus" s={12} />{f(x.amt)} from {x.src.name}</em>)}
          {s.cuts.map((x, i) => <em key={'c' + i} className="chip warn"><I n="minus" s={12} />{f(x.amt)} lent to {x.by.name}</em>)}
          {s.on && fundList(s).map((x, i) => <em key={'f' + i} className="chip"><I n="arrow" s={12} />{f(x.amt)} from {E.savings.find(v => v.id === x.from)?.name}</em>)}</span></span></Row>
    {tgt > 0 && s.status !== 'done' && <div className="goal"><div className="bar"><i className="g" style={{ width: Math.min(100, tgt ? bal / tgt * 100 : 0) + '%' }} /></div><small>{(tgt ? bal / tgt * 100 : 0).toFixed(0)}% of {f(tgt)} · {eta === 'done' ? 'reached' : eta ? `reached ~${label(eta)}` : s.end ? `short by ${f(tgt - E.balance(s, s.end))} at the end` : 'not reached in 20 years at this rate'}</small></div>}
  </div>;
}

function Saving({ E, V, m, ym, setM, open }) {
  const emg = V.sav.find(s => s.kind === 'emergency');
  const short_ = V.sav.filter(s => s.kind === 'short'), ongoing = V.sav.filter(s => s.kind === 'ongoing');
  const ess = E.view(E.now).essentials;
  return <>
    <Card title="Emergency fund" action={emg && <button className="lnk" onClick={() => open('goal', { t: 'saving', id: emg.id })}>Edit<I n="right" s={16} /></button>}>
      {emg ? (() => { const bal = E.balance(emg, ym), tgt = E.target(emg), eta = E.goalETA(emg); return <div className="emg2" role="button" tabIndex={0} onClick={() => open('goal', { t: 'saving', id: emg.id })}>
        <div className="emgtop"><span><small>Covers</small><b>{(bal / Math.max(1, ess)).toFixed(1)} <em>of {emg.emergency || 3} months</em></b></span><span className="r"><small>{emg.on ? 'Saving' : 'Paused'}</small><b>{f(emg.amt)}<em>/mo</em></b></span></div>
        <div className="bar"><i className="g" style={{ width: Math.min(100, bal / Math.max(1, tgt) * 100) + '%' }} /></div>
        <small>{f(bal)} of {f(tgt)} ETB · {eta === 'done' ? 'target reached' : eta ? `reached ~${label(eta)}` : 'raise the monthly amount to reach it'}. Target = {emg.emergency || 3} months × {f(ess)} ETB of your monthly costs.</small>
        <span className="chips2" onClick={e => e.stopPropagation()}>{emg.on && emg.amt > 0 && <PaidChip k={'sav:' + emg.id} m={m} ym={ym} setM={setM} E={E} word="saved" />}{ym <= E.now && <em className="chip" role="button" onClick={() => open('use', { sid: emg.id })}><I n="minus" s={12} />Use in an emergency</em>}{E.usesOf(emg.id, ym).map(u => <em key={u.id} className="chip warn">−{f(u.amt)}{u.note ? ' ' + u.note : ' used'}</em>)}{E.withdrawals(emg.id, ym).map((x, i) => <em key={'w' + i} className="chip warn"><I n="minus" s={12} />{f(x.amt)} for {x.once.name}</em>)}{emg.freed.map((x, i) => <em key={i} className="chip ok"><I n="plus" s={12} />{f(x.amt)} from {x.src.name}</em>)}{emg.cuts.map((x, i) => <em key={'c' + i} className="chip warn"><I n="minus" s={12} />{f(x.amt)} lent to {x.by.name}</em>)}</span>
      </div>; })() : <div className="setupemg"><Badge n="shield" tone="g" /><span><b>Money for surprises</b><small>Job loss, hospital, urgent repairs. Most people aim for 3-6 months of costs: for you that's {f(Math.round(ess * 3 / 1000) * 1000)}–{f(Math.round(ess * 6 / 1000) * 1000)} ETB.</small></span>
        <button onClick={() => open('goal', { t: 'saving', kind: 'emergency' })}>Set up</button></div>}
    </Card>
    <Card title="Short-term savings" action={<button className="lnk" onClick={() => open('goal', { t: 'saving', kind: 'short' })}><I n="plus" s={16} />Add</button>}>
      {short_.filter(s => s.status !== 'done').map(s => <SavingRow key={s.id} E={E} s={s} ym={ym} open={open} m={m} setM={setM} />)}
      {!short_.some(s => s.status !== 'done') && <Empty ic="calendar">A trip, a holiday, a new phone… Save a set amount over a few months.</Empty>}
    </Card>
    <Card title="Ongoing savings" action={<button className="lnk" onClick={() => open('goal', { t: 'saving', kind: 'ongoing' })}><I n="plus" s={16} />Add</button>}>
      {ongoing.map(s => <SavingRow key={s.id} E={E} s={s} ym={ym} open={open} m={m} setM={setM} />)}
      {!ongoing.length && <Empty ic="bank">House, car, children's future… Money you keep putting away every month.</Empty>}
    </Card>
    <Card title="Equb" action={<button className="lnk" onClick={() => open('equb', null)}><I n="plus" s={16} />Add</button>}>
      {E.equbs.filter(q => ym <= equbEnd(q)).map(q => { const on = equbOn(q, ym), done = ym > equbEnd(q), to = E.savings.find(s => s.id === q.to); return <Row key={q.id} ic="coins" tone={done ? 'g' : ''} onClick={() => open('equb', q)} right={<span className="r"><b className={on ? '' : 'muted'}>{on ? f(equbMonthly(q)) : done ? 'Done' : '–'}</b>{on && <small>/month</small>}</span>}>
        <span className={'tx' + (done ? ' done2' : '')}>{q.name}<small className="wrap">{f(q.amount)} {q.freq === 'weekly' ? 'a week' : 'a month'} · {q.members} people · ends {short(equbEnd(q))}</small>
          {q.turn && <span className={'turn' + (q.turn <= ym ? ' got' : '')}><I n={q.turn < ym ? 'check' : 'coins'} s={13} /><span>{q.turn < ym ? 'Collected' : q.turn === ym ? 'Our turn this month' : 'Our turn'} {short(q.turn)} · {f(equbPot(q))} ETB{to ? ` → ${to.name}` : ''}</span></span>}
          <span className="chips2">{on && <PaidChip k={'equb:' + q.id} m={m} ym={ym} setM={setM} E={E} />}</span></span></Row>; })}
      {!E.equbs.some(q => ym <= equbEnd(q)) && <Empty ic="coins">{E.equbs.length ? `No equb running in ${label(ym)}. Finished ones are hidden.` : 'In an equb? Add it to plan the contributions and your payout month.'}</Empty>}
    </Card>
    <Card title="Spending categories" action={<button className="lnk" onClick={() => open('goal', { t: 'cat' })}><I n="plus" s={16} />Add</button>}>
      {V.cat.map(c => { const done = c.end && ym > c.end, cm = E.catMonth(c, ym), past = ym <= E.now;
        return <div key={c.id}><Row ic={c.kind === 'sometimes' ? 'heart' : 'target'} onClick={() => open('goal', { t: 'cat', id: c.id })} right={<span className="r"><b className={done ? 'muted' : ''}>{done ? 'Ended' : f(c.amt)}</b>{!done && <small>{c.real ? 'your average' : '/month'}</small>}</span>}>
          <span className="tx">{c.name}<small className="wrap">{c.kind === 'sometimes' ? 'Sometimes' : 'Every month'}{cm.carry ? ` · ${cm.carry > 0 ? '+' : '−'}${f(Math.abs(cm.carry))} from last month` : ''}{c.end ? ` · until ${short(c.end)}` : ''}{c.over ? ' · changed this month' : ''}</small>
            {past && <span className="chips2">
              <em className="chip" role="button" onClick={e => { e.stopPropagation(); open('spend', { preset: 'cat:' + c.id }); }}><I n="plus" s={12} />Add what we used</em>
              {c.kind !== 'sometimes' && c.amt > 0 && <PaidChip k={'cat:' + c.id} m={m} ym={ym} setM={setM} E={E} word="all used" plan={c.amt} open={open} name={c.name} />}
            </span>}</span></Row>
          {past && (cm.used > 0 || cm.tracking) && <div className="goal"><div className="bar"><i className={cm.left < 0 ? 'bad' : ''} style={{ width: Math.min(100, cm.avail > 0 ? cm.used / cm.avail * 100 : 100) + '%' }} /></div>
            <small>Used {f(cm.used)} of {f(cm.avail)} · {cm.left >= 0 ? <><b className="g">{f(cm.left)} left</b> → moves to next month</> : <b className="neg">{f(-cm.left)} over</b>}</small></div>}
        </div>; })}
      {!V.cat.length && <Empty ic="target">Family support, social (weddings, funerals), entertainment… Every-month or sometimes.</Empty>}
    </Card>
  </>;
}

// "When it ends, the money goes to…" — split between one or more savings (shares in %), the rest stays free
export function Split({ E, value, onChange, exclude, amount }) {
  const rows = value || [];
  const opts = E.savings.filter(s => s.id !== exclude).map(s => ({ v: s.id, l: s.name, sub: skind(s) === 'emergency' ? 'Emergency fund' : skind(s) === 'short' ? 'Short-term' : 'Ongoing', ic: skind(s) === 'emergency' ? 'shield' : 'bank' }));
  const used = sum(rows, r => r.share), rest = Math.max(0, 1 - used);
  const set = (i, p) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  if (!opts.length) return <small className="foot">Add a saving first, then you can send this money there.</small>;
  return <div className="split">
    {rows.map((r, i) => <div className="splitr" key={i}>
      <Select value={r.to} options={opts} onChange={v => set(i, { to: v })} placeholder="Choose a saving" />
      <Money plain value={Math.round(r.share * 100)} onChange={v => set(i, { share: Math.min(100, v || 0) / 100 })} suffix="%" placeholder="50" />
      <button type="button" className="ic" aria-label="Remove" onClick={() => onChange(rows.filter((_, j) => j !== i))}><I n="x" s={16} /></button>
      {amount > 0 && <small>≈ {f(amount * r.share)} ETB/mo</small>}
    </div>)}
    <button type="button" className="wide ghost" onClick={() => onChange([...rows, { to: opts.find(o => !rows.some(r => r.to === o.v))?.v || opts[0].v, share: rows.length ? rest : 1 }])}><I n="plus" s={18} />{rows.length ? 'Add another saving' : 'Send it to a saving'}</button>
    {used > 1.001 ? <small className="err">Shares add up to {Math.round(used * 100)}%. Keep it at 100% or less.</small> : rest > 0.001 && <small className="foot">{Math.round(rest * 100)}%{amount > 0 ? ` (≈ ${f(amount * rest)} ETB)` : ''} stays as free money (left over).</small>}
  </div>;
}

// "Where does the money come from?" — cut from other savings while this one runs; the rest comes from left over
function Fund({ E, value, onChange, exclude, monthly, free }) {
  const rows = value || [];
  const opts = E.savings.filter(s => s.id !== exclude).map(s => ({ v: s.id, l: s.name, sub: `${f(E.view(E.now).sav.find(x => x.id === s.id)?.amt || 0)} ETB/mo now`, ic: skind(s) === 'emergency' ? 'shield' : 'bank' }));
  const cut = sum(rows, r => r.amt), fromLeft = Math.max(0, (monthly || 0) - cut);
  const set = (i, p) => onChange(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  return <div className="split">
    <div className={'fundleft ' + (fromLeft > free ? 'bad' : '')}><I n="wallet" s={18} /><span>From left over<small>You have {f(free)} ETB free a month{fromLeft > free ? `, ${f(fromLeft - free)} short` : ''}</small></span><b>{f(fromLeft)}</b></div>
    {rows.map((r, i) => <div className="splitr" key={i}>
      <Select value={r.from} options={opts} onChange={v => set(i, { from: v })} placeholder="Cut from…" />
      <Money value={r.amt} onChange={v => set(i, { amt: v || 0 })} suffix="ETB/mo" />
      <button type="button" className="ic" aria-label="Remove" onClick={() => onChange(rows.filter((_, j) => j !== i))}><I n="x" s={16} /></button>
    </div>)}
    {opts.length > 0 && <button type="button" className="wide ghost" onClick={() => onChange([...rows, { from: opts.find(o => !rows.some(r => r.from === o.v))?.v || opts[0].v, amt: Math.max(0, fromLeft - Math.max(0, free)) || null }])}><I n="minus" s={18} />Cut from another saving</button>}
    {rows.length > 0 && <small className="foot">Those savings get less while this one runs. When it's done, the cut amounts go back to them automatically.</small>}
  </div>;
}

// "Mark paid" chip for monthly costs (like "Mark received" on salaries). Only for this month and earlier.
export const PaidChip = ({ k, m, ym, setM, E, word = 'paid', plan, open, name }) => {
  if (ym > E.now) return null;
  const on = !!m.paid[k], used = plan != null ? E.usedOf(k, ym) : 0;
  const click = e => {
    e.stopPropagation();
    if (plan != null && open) return open('paid', { k, plan, name, word }); // ask how much (full or part)
    setM({ paid: { ...m.paid, [k]: !on } });
  };
  const W = word[0].toUpperCase() + word.slice(1);
  // "✓ Paid 900", "✓ Paid 300 of 350", or — from the Spend log, not marked yet — "Used 60 of 1,800"
  if (!on && used > 0) return <em className={'chip part' + (used > plan ? ' warn' : '')} role="button" onClick={click}>Used {f(used)} of {f(plan)}</em>;
  return <em className={'chip ' + (on ? 'ok' : '')} role="button" onClick={click}>{on ? <><I n="check" s={12} />{W}{plan != null ? ` ${f(used)}${used !== plan ? ` of ${f(plan)}` : ''}` : ''}</> : 'Mark ' + word}</em>;
};
const paidHead = (V, keys, ym, E) => { const xs = V.payables.filter(x => keys(x.key)); if (!xs.length || ym > E.now) return null; const n = xs.filter(x => x.paid).length, due = sum(xs.filter(x => !x.paid), x => Math.max(0, x.amt - x.used)); return <span className={'muted' + (n === xs.length ? ' g' : '')}>{n === xs.length ? 'All paid' : `${n}/${xs.length} paid · ${f(due)} to pay`}</span>; };

// Tick an item: record how much you bought now and at what price (starts at the planned price). Each purchase is logged as Asbeza spending.
export function BuySheet({ E, m, ym, setM, put, del, close, toast, me, g: g0 }) {
  const g = (m.groceries || []).find(x => x.id === g0.id) || g0;
  const st = gStatus(g), birr = st.birr;
  const [qty, setQty] = useState(st.rest || g.qty || 1);
  const [price, setPrice] = useState(birr ? (st.rest || g.price) : g.price); // for birr items: the amount paid now
  const [k, setK] = useState(0);
  const date = ym === E.now ? todayISO() : ym < E.now ? `${ym}-${p2(daysIn(ym))}` : `${ym}-01`;
  const total = birr ? price || 0 : (qty || 0) * (price || 0);
  const isDone = (buys, closed) => buys.length > 0 && (closed || (birr ? buys.reduce((a, x) => a + x.price, 0) : buys.reduce((a, x) => a + x.qty, 0)) >= (birr ? g.price : g.qty || 1) - 1e-9);
  const update = (buys, closed = g.closed) => setM({ groceries: m.groceries.map(x => (x.id === g.id ? { ...x, buys, closed: closed || undefined, checked: isDone(buys, closed), sid: undefined } : x)) });
  const clean = () => [...st.bs.filter(x => x.id !== 'legacy'), ...st.bs.filter(x => x.id === 'legacy').map(x => ({ ...x, id: uid() }))];
  const save = all => {
    const q = birr ? 1 : all ? st.rest : qty, pr = birr && all ? st.rest : price, sid = uid(), b = { id: uid(), qty: q, price: pr, sid, date };
    put('spend', sid, { date, amount: buyAmt(b, g), bucket: 'Asbeza', note: birr ? g.name : `${g.name} ${q} ${g.unit}`, by: me.role, at: Date.now(), gid: g.id });
    const buys = [...clean(), b], done = isDone(buys, g.closed);
    update(buys);
    toast(done ? `${g.name}: all bought` : birr ? `${g.name}: paid ${f(pr)}` : `${g.name}: ${q} ${g.unit} bought`); close();
  };
  const remove = b => { if (b.sid) del('spend', b.sid); const buys = st.bs.filter(x => x !== b).map(x => (x.id === 'legacy' ? { ...x, id: uid() } : x)); update(buys, buys.length ? g.closed : false); setK(k + 1); };
  const editPrice = (b, p) => {
    if (!(p > 0)) return;
    const buys = st.bs.map(x => (x === b ? { ...x, id: x.id === 'legacy' ? uid() : x.id, price: p } : x));
    if (b.sid) { const sp = E.list('spend').find(x => x.id === b.sid); if (sp) { const { id, ...d } = sp; put('spend', id, { ...d, amount: buyAmt({ ...b, price: p }, g) }); } }
    update(buys);
  };
  const finish = () => { update(clean(), true); toast(`${g.name}: finished`); close(); };
  const reopen = () => { update(clean(), false); setK(k + 1); };
  const unit = birr ? 'ETB' : g.unit, fmtQ = v => (birr ? f(v) : v);
  return <Sheet open title={g.name} onClose={close}
    foot={st.done ? <button onClick={close}>Done</button> : <><button className="alt" disabled={!birr && !(price > 0)} onClick={() => save(true)}>{st.bs.length ? (birr ? `Pay the rest (${f(st.rest)})` : `Buy the rest (${st.rest} ${g.unit})`) : birr ? `Paid all ${f(g.price)}` : 'Bought all'}</button><button disabled={!(price > 0) || (!birr && !(qty > 0))} onClick={() => save(false)}>{birr ? `Add ${f(price || 0)} ETB` : `Add ${qty || 0} ${g.unit}`}</button></>}>
    <div className={'calc ' + (st.done ? 'ok' : '')}><b>{birr ? `Paid ${f(st.got)} of ${f(st.want)} ETB` : `${st.got} of ${st.want} ${g.unit} bought`}</b>
      {st.closed ? ` · finished${st.under > 0 ? `, ${fmtQ(st.under)} ${unit} less than planned` : ''}` : st.rest > 0 ? ` · ${fmtQ(st.rest)} ${unit} left` : ' · all done'}</div>
    {st.bs.length > 0 && <Field label="Purchases" hint="Fix an amount if it was different. It updates the Asbeza spending too.">
      <div className="buys" key={k}>{st.bs.map((b, i) => <div className="buyr" key={b.id + i}>
        <span>{birr ? 'Paid' : `${b.qty} ${g.unit}`}{b.date && <small>{new Date(b.date + 'T12:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })}</small>}</span>
        <Money value={b.price} onChange={p => editPrice(b, p)} suffix={birr ? 'ETB' : `/${g.unit}`} />
        <b>{f(buyAmt(b, g))}</b>
        <button type="button" className="ic" aria-label="Remove purchase" onClick={() => remove(b)}><I n="x" s={16} /></button>
      </div>)}</div>
    </Field>}
    {!st.done && <>
      <div className="two">
        {!birr && <Field label="How much now?"><Money plain value={qty} onChange={setQty} suffix={g.unit} /></Field>}
        <Field label={birr ? 'Amount paid now' : `Price per ${g.unit}`} hint={birr ? `Planned ${f(g.price)} in total` : price === g.price ? 'Planned price' : `Planned: ${f(g.price)}`}><Money value={price} onChange={setPrice} /></Field>
      </div>
      {total > 0 && <div className="calc">{!birr && <>= <b>{f(total)} ETB</b>. </>}{birr ? (price < st.rest ? `The other ${f(st.rest - price)} ETB stay on the list.` : 'That covers it.') : qty < st.rest ? `The other ${Math.round((st.rest - qty) * 1000) / 1000} ${g.unit} stay on the list.` : ''}</div>}
      {st.part && <button type="button" className="wide ghost" onClick={finish}><I n="check" s={18} />That's all, we don't need the rest</button>}
    </>}
    {st.closed && <button type="button" className="lnk in" onClick={reopen}>Not finished? Put the rest back on the list</button>}
  </Sheet>;
}

export function BillSheet({ E, m, setM, put, del, close, toast, b }) {
  const [name, setName] = useState(b?.name || '');
  const [pricey, setPricey] = useState(b ? b.pricey : false);
  const [amt, setAmt] = useState(b ? m.fixed[b.key] ?? null : null);
  const save = () => {
    let key = b?.key;
    if (!b || b.custom) { const id = b?.id || uid(); key = 'bill:' + id; put('bill', id, { name: name.trim(), pricey, ord: b ? E.list('bill').find(x => x.id === id)?.ord ?? 0 : E.list('bill').length }); }
    if ((amt || 0) !== (m.fixed[key] || 0)) setM({ fixed: { ...m.fixed, [key]: amt || 0 } });
    toast(b ? 'Saved' : `${name.trim()} added`); close();
  };
  const remove = () => {
    if (b.custom) del('bill', b.id); else put('setting', 'main', { ...E.settings, hiddenBills: [...(E.settings.hiddenBills || []), b.key] });
    toast(`${b.name} removed`); close();
  };
  return <Sheet open title={b ? b.name : 'Add a bill'} onClose={close} foot={<Foot onDel={b ? remove : null} delText="Remove" save={save} ok={!!name.trim()} />}>
    {(!b || b.custom) ? <Field label="Name"><Text value={name} onChange={setName} placeholder="e.g. Maid, DSTV, School fees, Gym" icon="receipt" autoFocus={!b} /></Field> : <div className="calc">This is a built-in bill. You can change the amount, or remove it if you don't have it.</div>}
    <Field label="Amount this month" hint="Next months start from this amount."><Money value={amt} onChange={setAmt} /></Field>
    {(!b || b.custom) && <Toggle ic="trend" on={pricey} onChange={setPricey} title="Follows prices" sub="Goes up with inflation in future months (like electricity or transport). Leave off for fixed amounts like rent." />}
  </Sheet>;
}

// One-time cost: when it happens, how much, and where the money comes from (left over, savings, extra income, other)
export function OnceSheet({ E, ym, put, del, close, toast, o }) {
  const [name, setName] = useState(o?.name || '');
  const [amount, setAmount] = useState(o?.amount ?? null);
  const [when, setWhen] = useState(o?.ym || ym);
  const [note, setNote] = useState(o?.note || '');
  const [src, setSrc] = useState(() => (o?.sources || []).map(x => ({ ...x })));
  const set = (i, p) => setSrc(src.map((x, j) => (j === i ? { ...x, ...p } : x)));
  // "other income" entries already added in Income for that month, and how much of each is still unused (after the 10%)
  const incs = E.view(when).m.incomes || [];
  const used = id => sum(E.onces.filter(x => x.ym === when && x.id !== o?.id), x => sum(onceSrcs(x).filter(y => y.type === 'inc' && y.incId === id), y => y.amt));
  const availInc = id => { const i = incs.find(x => x.id === id); return i ? Math.round(i.amount * 0.9 - used(id)) : 0; };
  const incOpts = incs.map(i => ({ v: i.id, l: i.source, sub: `${f(i.amount)} ETB · ${f(availInc(i.id))} free to use (after 10%)`, ic: 'wallet' }));
  const add = t => setSrc([...src, { type: t, amt: null, ...(t === 'saving' ? { from: E.savings[0]?.id } : t === 'inc' ? { incId: incs.find(i => !src.some(x => x.incId === i.id))?.id || incs[0]?.id } : { label: '' }) }]);
  const other = sum(src, x => x.amt || 0), fromLeft = Math.max(0, (amount || 0) - other), over = other - (amount || 0);
  const fromInc = sum(src.filter(x => x.type === 'inc'), x => x.amt || 0);
  // free money in that month, without this cost
  const v = E.view(when), mine = o && o.ym === when ? onceFromLeft(o) : 0, free = Math.round(v.left + mine - Math.max(0, fromInc));
  const balBefore = id => { const s0 = E.savings.find(x => x.id === id); if (!s0) return 0; const prevOut = o && o.ym === when ? sum(onceSrcs(o).filter(x => x.type === 'saving' && x.from === id), x => x.amt) : 0; return Math.round(E.balance(s0, when) + prevOut); };
  const opts = E.savings.map(x => ({ v: x.id, l: x.name, sub: `${f(balBefore(x.id))} ETB by end of ${short(when)}`, ic: 'bank' }));
  const ok = name.trim() && amount > 0 && over <= 0;
  const save = () => {
    const sources = src.filter(x => x.amt > 0 && (x.type !== 'saving' || x.from) && (x.type !== 'inc' || x.incId)).map(x => ({ type: x.type, amt: x.amt, ...(x.type === 'saving' ? { from: x.from } : x.type === 'inc' ? { incId: x.incId, label: incs.find(i => i.id === x.incId)?.source || '' } : { label: (x.label || '').trim() }) }));
    put('once', o?.id || uid(), { name: name.trim(), amount, ym: when, note: note.trim(), sources });
    toast(`${name.trim()} planned for ${label(when)}`); close();
  };
  return <Sheet open title={o ? 'Edit one-time cost' : 'One-time cost'} onClose={close} foot={<Foot onDel={o ? () => { del('once', o.id); close(); } : null} save={save} ok={ok} />}>
    <Field label="What is it?"><Text value={name} onChange={setName} placeholder="e.g. Birthday party, Wedding gift" icon="heart" autoFocus={!o} /></Field>
    <div className="two">
      <Field label="How much?"><Money value={amount} onChange={setAmount} /></Field>
      <Field label="When"><MonthPick value={when} onChange={setWhen} /></Field>
    </div>
    <div className="qhd"><I n="wallet" s={18} /><b>Where does the money come from?</b></div>
    <div className="split">
      <div className={'fundleft ' + (fromLeft > free ? 'bad' : '')}><I n="wallet" s={18} /><span>From left over<small>{label(when).split(' ')[0]} has {f(Math.max(0, free))} ETB free{fromLeft > free ? `, ${f(fromLeft - Math.max(0, free))} short` : ''}</small></span><b>{f(fromLeft)}</b></div>
      {src.map((x, i) => <div className="srcr" key={i}>
        <span className="srct"><I n={x.type === 'saving' ? 'bank' : x.type === 'inc' ? 'wallet' : x.type === 'income' ? 'plus' : 'coins'} s={14} />{x.type === 'saving' ? 'From a saving' : x.type === 'inc' ? "From this month's income" : 'Gift / extra money'}</span>
        <div className="splitr">
          {x.type === 'saving' ? <Select value={x.from} options={opts} onChange={id => set(i, { from: id })} placeholder="Choose a saving" />
            : x.type === 'inc' ? <Select value={x.incId} options={incOpts} onChange={id => set(i, { incId: id })} placeholder="Choose the income" />
            : <Text value={x.label || ''} onChange={t => set(i, { label: t })} placeholder={x.type === 'income' ? 'e.g. Gift, Bonus' : 'e.g. Cash at home, Borrowed'} />}
          <Money value={x.amt} onChange={a => set(i, { amt: a })} />
          <button type="button" className="ic" aria-label="Remove" onClick={() => setSrc(src.filter((_, j) => j !== i))}><I n="x" s={16} /></button>
        </div>
        {x.type === 'saving' && x.amt > balBefore(x.from) && <small className="err">That saving will only have {f(balBefore(x.from))} ETB by then.</small>}
        {x.type === 'inc' && x.amt > availInc(x.incId) && <small className="err">Only {f(availInc(x.incId))} ETB of that income is free (after the 10% and other one-time costs).</small>}
      </div>)}
      <div className="srcadd">
        {incs.length > 0 && <button type="button" className="ghost" onClick={() => add('inc')}><I n="wallet" s={16} />This month's income</button>}
        {E.savings.length > 0 && <button type="button" className="ghost" onClick={() => add('saving')}><I n="bank" s={16} />From a saving</button>}
        <button type="button" className="ghost" onClick={() => add('income')}><I n="plus" s={16} />Gift / extra money</button>
        <button type="button" className="ghost" onClick={() => add('other')}><I n="coins" s={16} />Other</button>
      </div>
      {over > 0 && <small className="err">The sources add up to {f(over)} ETB more than the cost.</small>}
      {incs.length === 0 && <small className="foot">To use a bonus or side income, add it first in Budget → Income → "Other income this month" for {label(when)}. Then it shows here.</small>}
      <small className="foot">Whatever you don't cover comes from that month's left over. Money taken from a saving is removed from its balance in {label(when)}. "Gift / extra money" is for money you didn't add in Income.</small>
    </div>
    <Field label="Note (optional)"><Text value={note} onChange={setNote} placeholder="e.g. Cake, decoration, gift" icon="note" /></Field>
  </Sheet>;
}

// Change how much was paid (bills) or used (every-month categories)
export function PaidSheet({ E, m, ym, setM, close, toast, k, plan, name }) {
  const isCat = k.startsWith('cat:'), was = !!m.paid[k];
  const logged = E.actual(ym)[k] || 0; // what you logged in Spend for this, this month
  const [amt, setAmt] = useState(was ? m.paidAmt?.[k] ?? Math.max(plan, logged) : null);
  const set = a => { const pa = { ...(m.paidAmt || {}) }; if (a === plan) delete pa[k]; else pa[k] = a || 0; setM({ paid: { ...m.paid, [k]: true }, paidAmt: pa }); };
  const full = () => { set(Math.max(plan, logged)); toast(`${name}: ${isCat ? 'used' : 'paid'} in full`); close(); };
  const save = () => { set(Math.max(amt, logged)); toast(`${name}: ${isCat ? 'used' : 'paid'} ${f(Math.max(amt, logged))}`); close(); };
  const unmark = () => { const { [k]: _, ...pa } = m.paidAmt || {}; setM({ paid: { ...m.paid, [k]: false }, paidAmt: pa }); toast(logged ? `${name}: back to what's logged (${f(logged)})` : `${name}: not ${isCat ? 'used' : 'paid'}`); close(); };
  const verb = isCat ? 'used' : 'paid';
  return <Sheet open title={name} onClose={close} foot={<>{was && <button className="alt" onClick={unmark}>{isCat ? 'Not used' : 'Not paid'}</button>}<button disabled={!(amt > 0)} onClick={save}>Save {amt > 0 ? f(Math.max(amt, logged)) : ''}</button></>}>
    <div className="calc">Planned this month: <b>{f(plan)} ETB</b>{logged > 0 ? <><br />Already logged in Spend: <b>{f(logged)} ETB</b></> : null}{was ? <><br />Marked {verb}: <b>{f(Math.max(m.paidAmt?.[k] ?? plan, logged))}</b></> : null}</div>
    <button type="button" className={'wide fullbtn' + (was && (m.paidAmt?.[k] ?? plan) === plan ? ' on' : '')} onClick={full}><I n="check" s={18} />{isCat ? `Used it all (${f(Math.max(plan, logged))})` : `Paid in full (${f(Math.max(plan, logged))})`}</button>
    <div className="orl"><span>or</span></div>
    <Field label={isCat ? 'Total we used this month' : 'Total we paid this month'} hint={logged > 0 ? `Includes the ${f(logged)} already logged in Spend.` : null}><Money value={amt} onChange={setAmt} placeholder={f(plan)} /></Field>
    {amt > 0 && amt < logged && <small className="foot err">You already logged {f(logged)} in Spend, so the total can't be less than that.</small>}
    {amt > 0 && amt >= logged && amt !== plan && <div className={'calc ' + (amt < plan ? 'ok' : '')}>{amt < plan ? `${f(plan - amt)} ETB less than planned${isCat ? ' — it moves to next month.' : ' — it stays free this month.'}` : `${f(amt - plan)} ETB more than planned.`}</div>}
    <small className="foot">This is the same number as in Spend: adding spending there for {name} counts here too.</small>
  </Sheet>;
}

// Take money out of a saving (any saving that you use from time to time). The rest stays in it for next month.
export function UseSheet({ E, m, ym, setM, close, toast, sid }) {
  const s0 = E.savings.find(x => x.id === sid), uses = m.uses?.[sid] || [];
  const [amt, setAmt] = useState(null);
  const [note, setNote] = useState('');
  const bal = E.balance(s0, ym), emg = skind(s0) === 'emergency';
  const save = () => { setM({ uses: { ...(m.uses || {}), [sid]: [...uses, { id: uid(), amt, note: note.trim(), date: todayISO() }] } }); toast(`${f(amt)} taken from ${s0.name}`); close(); };
  const remove = id => setM({ uses: { ...(m.uses || {}), [sid]: uses.filter(u => u.id !== id) } });
  return <Sheet open title={`Use money from ${s0.name}`} onClose={close} foot={<button disabled={!(amt > 0)} onClick={save}>Take it out</button>}>
    <div className="calc">{f(bal)} ETB in {s0.name} by end of {label(ym)}{uses.length ? ' (after this month\'s uses)' : ''}. What you don't use stays there for next month.</div>
    {emg && <div className="calc">This is your emergency fund. Use it for real emergencies, and plan to put it back.</div>}
    <div className="two">
      <Field label="How much?"><Money value={amt} onChange={setAmt} autoFocus /></Field>
      <Field label="For what?"><Text value={note} onChange={setNote} placeholder="e.g. School fees" /></Field>
    </div>
    {amt > bal && <small className="foot err">That's more than the saving has.</small>}
    {uses.length > 0 && <Field label={`Used this month`}><div className="buys">{uses.map(u => <div className="buyr usr" key={u.id}><span>{u.note || 'Used'}{u.date && <small>{new Date(u.date + 'T12:00').toLocaleDateString('en', { month: 'short', day: 'numeric' })}</small>}</span><b>−{f(u.amt)}</b><button type="button" className="ic" aria-label="Remove" onClick={() => remove(u.id)}><I n="x" s={16} /></button></div>)}</div></Field>}
  </Sheet>;
}

const Foot = ({ onDel, delText = 'Delete', save, ok = true, saveText = 'Save' }) => <>{onDel && <button className="danger" onClick={onDel}><I n="trash" s={18} />{delText}</button>}<button disabled={!ok} onClick={save}>{saveText}</button></>;

export function IncomeSheet({ E, V, m, ym, setM, put, del, close, toast, me, item }) {
  const sal = item.salaryId && E.salaries.find(s => s.id === item.salaryId);
  const inc = item.incomeId && m.incomes.find(i => i.id === item.incomeId);
  const cur = sal && V.inc.sal.find(s => s.id === sal.id);
  const [name, setName] = useState(sal?.name ?? inc?.source ?? (item.salary ? 'Salary' : ''));
  const [owner, setOwner] = useState(sal?.owner ?? inc?.owner ?? me.role);
  const [amount, setAmount] = useState(inc?.amount ?? null);
  const [isSal, setIsSal] = useState(!!sal || !!item.salary);
  const [cal, setCal] = useState(sal?.cal || 'gc');
  const [payDay, setPayDay] = useState(sal?.payDay ?? 30);
  const [start, setStart] = useState(sal?.start ?? ym);
  const pd = Math.min(payDay, cal === 'ec' ? 30 : 31);
  const preview = [0, 1, 2].map(i => shift(ym, i)).map(y => ({ y, d: payDates({ payDay: pd, cal }, y) }));
  const save = () => {
    if (sal) { const s = { ...sal }; delete s.id; put('salary', sal.id, { ...s, name, owner, payDay: pd, cal }); toast('Saved'); }
    else if (isSal) {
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
    foot={<Foot onDel={sal || inc ? remove : null} delText={sal ? 'Stop salary' : 'Delete'} save={save} ok={name.trim() && (sal || amount > 0)} />}>
    <Field label="Source"><Text value={name} onChange={setName} placeholder="e.g. Salary, Bonus, Rent from shop" icon="wallet" /></Field>
    <Field label="Whose income"><Seg value={owner} onChange={setOwner} options={['Kal', 'Fom']} /></Field>
    {sal ? <PayChange E={E} m={m} ym={ym} setM={setM} put={put} toast={toast} sal={sal} cur={cur} />
      : <Field label={isSal ? 'Usual amount per payday' : 'Amount'}><Money value={amount} onChange={setAmount} /></Field>}
    {!sal && <Toggle ic="repeat" on={isSal} onChange={setIsSal} title="This is a salary" sub="Same amount every month on its pay day, so you don't add it again" />}
    {isSal && <>
      <Field label="Paid by which calendar?"><Seg value={cal} onChange={setCal} options={[['gc', 'Gregorian (Dec, Jan…)'], ['ec', 'Ethiopian (Hidar, Tahsas…)']]} /></Field>
      <Field label={cal === 'ec' ? 'Pay day of the Ethiopian month' : 'Pay day'}><DayGrid value={pd} onChange={setPayDay} max={cal === 'ec' ? 30 : 31} /></Field>
      <div className="calc"><b>Next paydays:</b> {preview.map(({ y, d }) => d.map(x => cal === 'ec' ? `${x.g.d ? new Date(x.g.y, x.g.m - 1, x.g.d).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : ''} (${ecLabel(x.ec)})${x.early ? ` for ${short(y)}` : ''}` : gDate(y, x.day)).join(' & ')).join(' · ')}
        {cal === 'ec' && <small>The Gregorian date moves a few days each month because Ethiopian months are 30 days and Pagume isn't paid. When a payday lands on the last day of a month, it's counted for the next month, so every month gets one salary.</small>}</div>
      {!sal && <Field label="First month"><MonthPick value={start} onChange={setStart} /></Field>}
    </>}
  </Sheet>;
}

// Salary pay: the usual amount, one-time changes (only this month) and lasting changes (from a month on)
function PayChange({ E, m, ym, setM, put, toast, sal, cur }) {
  const [open, setOpen] = useState(false);
  const [dir, setDir] = useState('drop');
  const [unit, setUnit] = useState('pct');
  const [value, setValue] = useState(null);
  const [reason, setReason] = useState('');
  const [scope, setScope] = useState('once');
  const [k, setK] = useState(0);
  const per = cur?.per ?? sal.amount, usual = cur?.usual ?? per, mon = label(ym).split(' ')[0];
  const sign = dir === 'drop' ? -1 : 1;
  const baseFor = scope === 'once' ? usual : per;
  const delta = value ? sign * (unit === 'pct' ? baseFor * value / 100 : value) : 0;
  const tag = `${sign < 0 ? '−' : '+'}${unit === 'pct' ? value + '%' : f(value) + ' ETB'}`;
  const save = () => {
    const why = reason.trim() || (dir === 'drop' ? 'Pay cut' : 'Raise');
    if (scope === 'once') {
      setM({ adj: { ...(m.adj || {}), [sal.id]: [...(m.adj?.[sal.id] || []), { id: uid(), label: why, unit, value: sign * value }] } });
      toast(`${why} ${tag} for ${mon} only`);
    } else {
      const s = { ...sal }; delete s.id;
      const np = Math.round(per + delta);
      if (ym <= (s.start || ym)) s.amount = np; else s.changes = { ...(s.changes || {}), [ym]: np };
      s.notes = { ...(s.notes || {}), [ym]: `${why} ${tag}` };
      put('salary', sal.id, s);
      toast(`New pay ${f(np)} from ${label(ym)} on`);
    }
    setValue(null); setReason(''); setK(k + 1); setOpen(false);
  };
  const dropOnce = id => setM({ adj: { ...(m.adj || {}), [sal.id]: (m.adj?.[sal.id] || []).filter(a => a.id !== id) } });
  const dropLasting = key => { const s = { ...sal }; delete s.id; const { [key]: _, ...ch } = s.changes || {}; const { [key]: __, ...nt } = s.notes || {}; put('salary', sal.id, { ...s, changes: ch, notes: nt }); toast('Change removed'); };
  const hist = Object.keys(sal.changes || {}).sort();
  return <div className="pay">
    <div className="payhd"><span><small>Pay in {mon}</small><b>{f(cur?.amt ?? usual)} ETB</b></span>{cur && cur.amt !== usual && <span className="r"><small>usually</small><b className="muted">{f(usual)}</b></span>}</div>
    {cur?.adj?.map(a => <div className="payr" key={a.id}><em className={'chip ' + (a.delta < 0 ? 'warn' : 'ok')}>{mon} only</em><span>{a.label} {a.value < 0 ? '−' : '+'}{a.unit === 'pct' ? Math.abs(a.value) + '%' : f(Math.abs(a.value))}</span><b className={a.delta < 0 ? 'neg' : 'g'}>{a.delta < 0 ? '−' : '+'}{f(Math.abs(a.delta))}</b><button type="button" className="ic sm2" aria-label="Remove" onClick={() => dropOnce(a.id)}><I n="x" s={14} /></button></div>)}
    {cur?.over && <div className="payr"><em className="chip warn">{mon} only</em><span>Set by hand</span><b>{f(cur.amt)}</b><button type="button" className="ic sm2" aria-label="Undo" onClick={() => { const { [sal.id]: _, ...rest } = m.sal; setM({ sal: rest }); }}><I n="x" s={14} /></button></div>}
    {(hist.length > 0) && <div className="payhist"><small>Usual pay over time</small>
      <div className="payr"><em className="chip">From {short(sal.start || ym)}</em><span>Started at</span><b>{f(sal.amount)}</b><i className="sp" /></div>
      {hist.map(h => <div className="payr" key={h}><em className="chip">From {short(h)}</em><span>{sal.notes?.[h] || 'Changed'}</span><b>{f(sal.changes[h])}</b><button type="button" className="ic sm2" aria-label="Remove change" onClick={() => dropLasting(h)}><I n="x" s={14} /></button></div>)}</div>}
    {!open ? <button type="button" className="wide ghost" onClick={() => setOpen(true)}><I n="plus" s={18} />Change pay (drop or raise)</button> : <div className="paybox" key={k}>
      <div className="two"><Seg value={dir} onChange={setDir} options={[['drop', 'Drop'], ['raise', 'Raise']]} /><Seg value={unit} onChange={setUnit} options={[['pct', '%'], ['amt', 'ETB']]} /></div>
      <div className="two">
        <Field label={unit === 'pct' ? 'By how much' : 'Amount'}><Money plain={unit === 'pct'} value={value} onChange={setValue} suffix={unit === 'pct' ? '%' : 'ETB'} placeholder={unit === 'pct' ? '10' : '0'} /></Field>
        <Field label="Reason"><Text value={reason} onChange={setReason} placeholder={dir === 'drop' ? 'Health insurance' : 'Raise'} /></Field>
      </div>
      <Field label="For how long?"><Seg value={scope} onChange={setScope} options={[['once', `Only ${mon}`], ['on', `From ${mon} on`]]} /></Field>
      {value > 0 && <div className={'calc ' + (sign > 0 ? 'ok' : '')}>{scope === 'once' ? <>{mon}: {f(cur?.amt ?? usual)} → <b>{f((cur?.amt ?? usual) + delta)} ETB</b>. Next month goes back to normal.</> : <>Usual pay: {f(per)} → <b>{f(per + delta)} ETB</b> every month from {label(ym)}. The forecast updates too.</>}</div>}
      <div className="row2"><button type="button" className="alt" onClick={() => setOpen(false)}>Cancel</button><button type="button" disabled={!(value > 0)} onClick={save}>Apply</button></div>
    </div>}
  </div>;
}

export function GrocerySheet({ E, m, setM, put, del, close, g, me }) {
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
  return <Sheet open title={g ? 'Edit item' : 'Add asbeza item'} onClose={close}
    foot={<Foot onDel={g ? () => { buysOf(g).forEach(b => b.sid && del('spend', b.sid)); setM({ groceries: m.groceries.filter(x => x.id !== g.id) }); close(); } : null} delText="Remove" save={save} ok={name.trim() && price > 0} />}>
    <Field label="Item"><Text value={name} onChange={setName} placeholder="e.g. Teff, Oil, Sugar" icon="bag" /></Field>
    <Field label="Unit"><Chips value={unit} options={UNITS} onChange={setUnit} /></Field>
    <div className="two">
      {!birr && <Field label="Quantity"><Money plain value={qty} onChange={setQty} suffix={unit} placeholder="1" /></Field>}
      <Field label={birr ? 'Amount' : `Price per ${unit}`}><Money value={price} onChange={setPrice} /></Field>
    </div>
    {!birr && price > 0 && <div className="calc">= <b>{f((qty || 1) * price)} ETB</b></div>}
    {g && buysOf(g).length > 0 && (() => { const st = gStatus(g); return <div className="calc ok"><I n="check" s={16} />{g.unit === 'birr' ? `Paid ${f(st.spent)} ETB` : `Bought ${st.got} of ${st.want} ${g.unit} for ${f(st.spent)} ETB`}. The price here is the plan for what's left; what you paid is kept with each purchase (tick the box to see or change).</div>; })()}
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
  const [after, setAfter] = useState(() => (l ? afterList(l) : E.savings[0] ? [{ to: (E.savings.find(x => skind(x) === 'emergency') || E.savings[0]).id, share: 1 }] : []));
  const n = Math.max(0, Math.min(120, Math.round(months || 0)));
  const rows = Array.from({ length: n }, (_, i) => plan[i] ?? (total && n ? Math.round(total / n) : null));
  const sched = mode === 'custom' ? rows : Array.from({ length: n }, () => (total && n ? total / n : 0));
  const tot = mode === 'custom' ? sum(rows) : total || 0;
  const last = sched.at(-1) || 0, share = V.net > 0 ? last / V.net * 100 : 0;
  const setRow = (i, v) => setPlan(p => { const a = [...rows]; a[i] = v; return a; });
  const opts = [...E.savings.map(s => ({ v: s.id, l: s.name, sub: 'Savings goal', ic: 'bank' })), { v: '', l: 'Keep it as free money', ic: 'wallet' }];
  const save = () => { put('loan', l?.id || uid(), { name: name.trim(), mode, total: tot, months: n, start, after, plan: mode === 'custom' ? rows.map(x => x || 0) : null }); toast(after.length ? `When it's paid off, the money goes to ${after.length} saving${after.length > 1 ? 's' : ''}` : 'Saved'); close(); };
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
    <Field label="When it's paid off, the payment goes to" hint={`From ${n ? label(shift(start, n)) : '…'}, as the same share of your pay the last payment took${share ? ` (${share.toFixed(1)}%)` : ''}. You can still change any month.`}>
      <Split E={E} value={after} onChange={setAfter} amount={last} />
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
  const [after, setAfter] = useState(() => (q ? afterList(q) : []));
  const d = { amount: amount || 0, freq, members: Math.round(members || 0), start };
  const ok = name.trim() && amount > 0 && d.members >= 2;
  const end = ok ? equbEnd(d) : null, bad = turn && end && (turn < start || turn > end);
  const opts = [...E.savings.map(s => ({ v: s.id, l: s.name, sub: 'Savings goal', ic: 'bank' })), { v: '', l: 'Spend / decide later', sub: 'Counted as left over that month', ic: 'wallet' }];
  const save = () => { put('equb', q?.id || uid(), { name: name.trim(), ...d, turn, to, after }); toast(turn ? `Payout of ${f(equbPot(d))} planned for ${label(turn)}` : 'Saved'); close(); };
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
    <Field label="When the equb ends, the monthly contribution goes to" hint={end ? `From ${label(shift(end, 1))}.` : null}><Split E={E} value={after} onChange={setAfter} amount={ok ? equbMonthly(d) : 0} /></Field>
  </Sheet>;
}

export function GoalSheet(c) {
  return c.t === 'saving' ? <SavingSheet {...c} /> : <CategorySheet {...c} />;
}

function SavingSheet({ E, V, m, ym, setM, put, del, close, toast, id, kind: newKind }) {
  const doc = id && E.savings.find(x => x.id === id);
  const cur = id && V.sav.find(x => x.id === id);
  const kind = doc ? skind(doc) : newKind || 'ongoing';
  const [name, setName] = useState(doc?.name || (kind === 'emergency' ? 'Emergency fund' : ''));
  const [note, setNote] = useState(doc?.note || '');
  const [type, setType] = useState(kind);
  const [start, setStart] = useState(doc?.start || ym);
  const [months, setMonths] = useState(doc?.end ? idx(doc.end) - idx(doc.start || ym) + 1 : 3);
  const [target, setTarget] = useState(doc?.target ?? null);
  const [amount, setAmount] = useState(cur ? (cur.on ? cur.base : atMonth(doc, ym).amount) : null);
  const [scope, setScope] = useState('on');
  const [bal, setBal] = useState(doc?.balance ?? null);
  const [rate, setRate] = useState(doc?.rate ?? null);
  const [emg, setEmg] = useState(doc?.emergency || 3);
  const [fund, setFund] = useState(doc ? fundList(doc) : []);
  const [after, setAfter] = useState(() => (doc ? afterList(doc) : []));
  const [spend, setSpend] = useState(doc ? doc.spend !== false : true);
  const isShort = type === 'short';
  const n = Math.max(1, Math.round(months || 1)), end = isShort ? shift(start, n - 1) : null;
  const monthly = isShort ? Math.max(0, Math.ceil(((target || 0) - (bal || 0)) / n)) : amount || 0;
  // free money in the start month, adding back what this saving already takes
  const sv = E.view(start > ym ? start : ym), mine = sv.sav.find(x => x.id === id);
  const free = Math.round(sv.left + (mine?.amt || 0));
  const changed = doc && !isShort && cur?.on && amount !== cur.base;
  const ess = E.view(E.now).essentials, emgT = Math.round(emg * ess / 1000) * 1000;
  const ok = name.trim() && (isShort ? target > 0 : true) && sum(after, a => a.share) <= 1.001;
  const save = () => {
    const d = { ...(doc || {}), name: name.trim(), note, kind: type, start, rate: rate || 0, fund: fund.filter(a => a.from && a.amt > 0) }; delete d.id; delete d.emergency;
    if (bal !== (doc?.balance ?? null) || !doc) { d.balance = bal || 0; d.balanceAt = bal ? E.now : start > E.now ? start : E.now; }
    if (type === 'emergency') { d.emergency = emg; d.target = 0; d.end = null; }
    else if (isShort) { d.target = target; d.end = end; d.after = after; d.spend = spend; d.amount = monthly; d.changes = {}; }
    else { d.target = target || 0; d.end = null; }
    const k = id || uid();
    let over = m.savings;
    if (!isShort) {
      if (!doc) d.amount = amount || 0;
      else if (changed) {
        if (scope === 'once') over = { ...over, [k]: amount || 0 };
        else { if (ym <= (d.start || ym)) d.amount = amount || 0; else d.changes = { ...(d.changes || {}), [ym]: amount || 0 }; const { [k]: _, ...rest } = over; over = rest; }
      }
    }
    put('saving', k, d); if (over !== m.savings) setM({ savings: over });
    toast(!doc ? (start > E.now ? `Planned: starts ${label(start)}` : 'Saving started') : changed && scope === 'on' ? `Updated from ${label(ym)} on` : 'Saved'); close();
  };
  const title = (doc ? 'Edit ' : 'New ') + (type === 'emergency' ? 'emergency fund' : isShort ? 'short-term saving' : 'saving');
  return <Sheet open title={title} onClose={close} foot={<Foot onDel={doc ? () => { del('saving', id); close(); } : null} save={save} ok={ok} saveText={doc ? 'Save' : start > E.now ? 'Plan it' : 'Start saving'} />}>
    {type !== 'emergency' && <Field label="What kind?"><Seg value={type} onChange={setType} options={[['short', 'Short-term (a few months)'], ['ongoing', 'Ongoing']]} /></Field>}
    <Field label="Name"><Text value={name} onChange={setName} placeholder={isShort ? 'e.g. Trip to Lalibela' : 'e.g. House, Car'} icon={isShort ? 'calendar' : type === 'emergency' ? 'shield' : 'bank'} /></Field>
    {type === 'emergency' && <>
      <Field label="Cover how many months of costs?"><Seg value={emg} onChange={setEmg} options={[[3, '3 months'], [6, '6 months'], [12, '12 months']]} /></Field>
      <div className="calc ok">{emg} × {f(ess)} ETB monthly costs = <b>{f(emgT)} ETB</b> target. It updates when your costs change.</div>
    </>}
    {isShort ? <>
      <div className="two">
        <Field label="How much do you need?"><Money value={target} onChange={setTarget} /></Field>
        <Field label="Over"><Money plain value={months} onChange={setMonths} suffix="months" placeholder="3" /></Field>
      </div>
      <Field label="Start saving in" hint={start > E.now ? `You'll see it from ${label(start)}. Until then it's planned.` : null}><MonthPick value={start} onChange={setStart} /></Field>
      {target > 0 && <div className="calc"><b>{f(monthly)} ETB</b> a month · {label(start)} to {label(end)}{bal ? ` (you already have ${f(bal)})` : ''}</div>}
    </> : <>
      <Field label={doc && cur?.on ? `Monthly amount in ${label(ym)}` : 'Monthly amount'}><Money value={amount} onChange={setAmount} /></Field>
      {cur?.freed?.length > 0 && <div className="calc ok"><I n="plus" s={16} />Plus {cur.freed.map(x => `${f(x.amt)} from ${x.src.name}`).join(', ')}</div>}
      {cur?.cuts?.length > 0 && <div className="calc"><I n="minus" s={16} />Minus {cur.cuts.map(x => `${f(x.amt)} lent to ${x.by.name}`).join(', ')}, until it's done</div>}
      {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
      {cur?.over && <button className="lnk in" onClick={() => { const { [id]: _, ...rest } = m.savings; setM({ savings: rest }); close(); }}>Changed this month. Undo and use the usual amount</button>}
      {!doc && <Field label="Start in" hint={start > E.now ? `Planned: it appears from ${label(start)}.` : null}><MonthPick value={start} onChange={setStart} /></Field>}
    </>}
    <div className="qhd"><I n="wallet" s={18} /><b>Where does the money come from?</b></div>
    <Fund E={E} value={fund} onChange={setFund} exclude={id} monthly={monthly} free={free} />
    <div className="two">
      <Field label="Saved so far" hint="Balance today"><Money value={bal} onChange={setBal} /></Field>
      <Field label="Interest" hint="Bank's yearly rate"><Money plain value={rate} onChange={setRate} suffix="%/yr" placeholder="e.g. 7" /></Field>
    </div>
    {type === 'ongoing' && <Field label="Target (optional)" hint="We'll estimate when you reach it."><Money value={target} onChange={setTarget} /></Field>}
    {isShort && <>
      <div className="qhd"><I n="calendar" s={18} /><b>When it's done ({label(end)})</b></div>
      <Toggle ic="bag" on={spend} onChange={setSpend} title="We'll use the money" sub="e.g. pay for the trip. The balance is spent at the end." />
      <Field label={`The ${f(Math.max(0, monthly - sum(fund, a => a.amt || 0)))} ETB/mo from left over then goes to`} hint={fund.length ? 'The amounts cut from other savings go back to them automatically.' : null}>
        <Split E={E} value={after} onChange={setAfter} exclude={id} amount={Math.max(0, monthly - sum(fund, a => a.amt || 0))} />
      </Field>
    </>}
    <Field label="Bank / where it's kept"><Text value={note} onChange={setNote} placeholder="e.g. CBE, Awash" icon="note" /></Field>
  </Sheet>;
}

function CategorySheet({ E, V, m, ym, setM, put, del, close, toast, id }) {
  const doc = id && E.cats.find(x => x.id === id);
  const cur = id && V.cat.find(x => x.id === id);
  const [name, setName] = useState(doc?.name || '');
  const [note, setNote] = useState(doc?.note || '');
  const [kind, setKind] = useState(doc?.kind || 'monthly');
  const [amount, setAmount] = useState(cur ? (cur.real ? cur.plan : cur.amt) : null);
  const [scope, setScope] = useState('on');
  const [hasEnd, setHasEnd] = useState(!!doc?.end);
  const [end, setEnd] = useState(doc?.end || shift(ym, 5));
  const [after, setAfter] = useState(() => (doc ? afterList(doc) : []));
  const base = cur ? (cur.real ? cur.plan : cur.amt) : null;
  const changed = doc && amount !== base;
  const save = () => {
    const d = { ...(doc || {}), name: name.trim(), note, kind, end: kind === 'monthly' && hasEnd ? end : null, after: kind === 'monthly' && hasEnd ? after : [] }; delete d.id;
    if (!d.since) d.since = E.now;
    const k = id || uid();
    let over = m.cats;
    if (!doc) d.amount = amount || 0;
    else if (changed) {
      if (scope === 'once') over = { ...over, [k]: amount || 0 };
      else { d.changes = { ...(d.changes || {}), [ym]: amount || 0 }; const { [k]: _, ...rest } = over; over = rest; }
    }
    put('cat', k, d); if (over !== m.cats) setM({ cats: over });
    toast(changed && scope === 'on' ? `Updated from ${label(ym)} on` : 'Saved'); close();
  };
  const p = doc && kind === 'sometimes' ? E.pot(doc, ym) : null;
  return <Sheet open title={(doc ? 'Edit ' : 'Add ') + 'spending category'} onClose={close} foot={<Foot onDel={doc ? () => { del('cat', id); close(); } : null} save={save} ok={name.trim()} />}>
    <Field label="Name"><Text value={name} onChange={setName} placeholder="e.g. Social, Entertainment, School fees" icon="target" /></Field>
    <Field label="How often does it happen?"><Seg value={kind} onChange={setKind} options={[['monthly', 'Every month'], ['sometimes', 'Sometimes']]} /></Field>
    {kind === 'sometimes' && <div className="calc">Set aside a small amount every month. What you don't use stays in this category's pot, so the money is ready for the month a wedding, funeral or outing comes. Log what you really spend in Spend.</div>}
    <Field label={kind === 'sometimes' ? 'Set aside each month' : doc ? `Monthly amount in ${label(ym)}` : 'Monthly amount'} hint={cur?.real ? `Future months use your real average (${f(cur.amt)}) from the spending log.` : null}><Money value={amount} onChange={setAmount} /></Field>
    {p != null && <div className={'calc ' + (p < 0 ? '' : 'ok')}>Pot now: <b>{f(p)} ETB</b>{p < 0 ? ' (you spent more than you set aside, consider raising the monthly amount)' : ' available'}</div>}
    {cur?.over && <button className="lnk in" onClick={() => { const { [id]: _, ...rest } = m.cats; setM({ cats: rest }); close(); }}>Changed this month. Undo and use the usual amount</button>}
    {changed && <Field label="Apply this change"><Seg value={scope} onChange={setScope} options={[['on', `From ${short(ym)} on`], ['once', 'Only this month']]} /></Field>}
    {kind === 'monthly' && <>
      <Toggle ic="calendar" on={hasEnd} onChange={setHasEnd} title="It ends at some point" sub="e.g. school fees for one term, a course, a rental" />
      {hasEnd && <>
        <Field label="Last month"><MonthPick value={end} onChange={setEnd} /></Field>
        <Field label="After that, the money goes to"><Split E={E} value={after} onChange={setAfter} amount={amount || 0} /></Field>
      </>}
    </>}
    <Field label="Note"><Text value={note} onChange={setNote} placeholder="Optional" icon="note" /></Field>
  </Sheet>;
}
