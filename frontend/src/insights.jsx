import { useState } from 'react';
import { f, idx, short, mon, label, sum } from './calc';
import { I, Badge, Card, Empty, Seg, Toggle, BalanceChart, Bars } from './ui';

const pc = (a, b) => (b > 0 ? a / b * 100 : 0);

export function Insights({ E, jump, open }) {
  const [seg, setSeg] = useState('forecast');
  return <>
    <Seg value={seg} onChange={setSeg} options={[['forecast', 'Forecast'], ['year', 'Year summary']]} />
    {seg === 'forecast' ? <Forecast E={E} jump={jump} openSettings={() => open('settings')} /> : <Year E={E} />}
  </>;
}

function Forecast({ E, jump, openSettings }) {
  const [n, setN] = useState(12);
  const [real, setReal] = useState(false);
  const fc = E.forecast(n), ev = E.events(n);
  const d = fc.map(x => ({ ...x, bal: real ? x.real : x.bal }));
  const last = d.at(-1), avgLeft = fc.reduce((a, x) => a + x.left, 0) / fc.length, low = [...fc].sort((a, b) => a.left - b.left)[0];
  const realCats = fc.at(-1).cat.filter(c => c.real);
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
    {ev.length > 0 && <Card title="What changes">{ev.map(e => <div className="evr" key={e.ym + e.text}><Badge n={e.ic} tone="g" /><span>{e.text}<small>{e.sub}</small></span><em className="tag">{short(e.ym)}</em></div>)}</Card>}
    <Card title="Month by month">
      <div className="fth"><span>Month</span><span>Saving</span><span>Left over</span></div>
      {fc.map(x => <button key={x.ym} className="ftr" onClick={() => jump(x.ym)}>
        <span>{short(x.ym)}{(x.sav.some(s => s.freed.length) || x.eqIn.length > 0) && <I n="plus" s={12} />}</span>
        <span className="g">{f(x.saved)}</span>
        <span className={x.left < 0 ? 'neg' : ''}>{f(x.left)}{x.band > 0 && <small>±{f(x.band)}</small>}</span>
      </button>)}
      <small className="foot">Uses your salaries (on their real pay dates), fixed costs, usual groceries, loans, equb and goals. Market-priced costs grow with each item's price trend or ~{E.settings.inflation}%/yr.
        {realCats.length > 0 ? ` ${realCats.map(c => c.name).join(', ')} use${realCats.length === 1 ? 's' : ''} what you really spent (last 3 logged months).` : ' Log spending for 2+ months and categories will use your real averages.'} <button className="lnk in" onClick={openSettings}>Change inflation</button></small>
    </Card>
  </>;
}

function Year({ E }) {
  const [y, setY] = useState(+E.now.slice(0, 4));
  const Y = E.year(y);
  const anyActual = Y.actual > 0;
  const bars = Y.ms.map(x => ({ l: mon(x.ym)[0], v: x.logged && !x.future ? x.actTotal : x.v.spent - x.v.saved, faint: x.future || !x.logged, tip: `${label(x.ym)} · ${x.future ? 'forecast (planned)' : x.logged ? 'really spent (log)' : 'planned, nothing logged'}` }));
  const best = [...Y.ms.filter(x => !x.future)].sort((a, b) => b.v.left - a.v.left)[0];
  const rate = pc(Y.saved, Y.income - Y.tithe);
  const shown = b => (b.track && anyActual ? b.act : b.plan), top = Math.max(1, ...Y.by.map(shown));
  return <>
    <div className="mo"><button aria-label="Previous year" onClick={() => setY(y - 1)}><I n="left" /></button><div className="mol"><b>{y}</b>{Y.futureFrom >= 0 && <em className="tag fc">{Y.futureFrom === 0 ? 'Forecast' : `Forecast from ${mon(Y.ms[Y.futureFrom].ym)}`}</em>}</div><button aria-label="Next year" onClick={() => setY(y + 1)}><I n="right" /></button></div>
    <div className="hero">
      <small>Savings grew in {y}</small>
      <h1 className="g">+{f(Y.endBal - Y.startBal)}<em> ETB</em></h1>
      <div className="range">From {f(Y.startBal)} to <b>{f(Y.endBal)}</b> ETB · you put away {rate.toFixed(0)}% of take-home pay</div>
    </div>
    <div className="stats">
      <div><small>Income</small><b>{f(Y.income)}</b></div>
      <div><small>{anyActual ? 'Logged spending' : 'Planned costs'}</small><b>{f(anyActual ? Y.actual : Y.planned)}</b></div>
      <div><small>Saved</small><b className="g">{f(Y.saved)}</b></div>
    </div>
    <Card title="Spending by month"><Bars data={bars} /><small className="foot">Solid bars = what you logged. Faded = planned (no log yet, or future months).</small></Card>
    <Card title="Where it went" action={anyActual ? <span className="muted">logged / planned</span> : null}>
      {Y.by.filter(b => b.plan > 0 || b.act > 0).map(b => { const over = b.track && b.act > b.plan && anyActual; return <div className="it" key={b.name}>
        <div className="gr"><div className="l"><span>{b.name}</span><b className={over ? 'neg' : ''}>{b.track && anyActual ? <>{f(b.act)}<small className="of"> / {f(b.plan)}</small></> : f(b.plan)}</b></div>
          <div className="bar"><i className={over ? 'bad' : b.name.startsWith('Savings') ? 'g' : ''} style={{ width: pc(shown(b), top) + '%' }} /></div></div></div>; })}
    </Card>
    <Card title="The year in numbers">
      {[['receipt', 'Loan payments', Y.loans], ['coins', 'Equb contributions', Y.equb], ['heart', '10% set aside', Y.tithe], ['wallet', 'Left over (planned)', sum(Y.ms, x => x.v.left)]].map(([ic, t, v]) => <div className="it" key={t}><Badge n={ic} /><span className="tx">{t}</span><b>{f(v)}</b></div>)}
      {best && <div className="it"><Badge n="spark" tone="g" /><span className="tx">Best month<small>Most left over</small></span><b>{label(best.ym).split(' ')[0]}</b></div>}
    </Card>
  </>;
}
