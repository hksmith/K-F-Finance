import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { p2, label, f, short } from './calc';

// Icons (24px stroke set)
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  receipt: '<path d="M4 2v20l2-1.5L8 22l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V2l-2 1.5L16 2l-2 1.5L12 2l-2 1.5L8 2 6 3.5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  tasks: '<path d="m9 11 3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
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
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  spark: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.1 10.4A6 6 0 1 1 10.3 18"/><path d="M7 6h1v4"/><path d="m16.7 13.9.7.7-2.8 2.8"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01M15 9h.01"/>',
  pie: '<path d="M21.2 15.9A10 10 0 1 1 8 2.8"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  minus: '<path d="M5 12h14"/>',
  note: '<path d="M4 4h16v12l-4 4H4z"/><path d="M16 20v-4h4"/>',
};
export const I = ({ n, s = 20, className }) => <svg className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: P[n] }} />;
export const Logo = ({ s = 28 }) => <svg width={s} height={s} viewBox="0 80 512 352" aria-hidden="true"><circle cx="205" cy="256" r="88" fill="none" stroke="#3d9bff" strokeWidth="38" /><circle cx="307" cy="256" r="88" fill="none" stroke="#e8f3ff" strokeWidth="38" /></svg>;
export const Badge = ({ n, tone }) => <i className={'bd' + (tone ? ' ' + tone : '')}><I n={n} s={18} /></i>;

export const Card = ({ title, action, children, className = '' }) => <section className={className}>{(title || action) && <div className="cardhd">{title && <h3>{title}</h3>}{action}</div>}{children}</section>;
// A list row. Tapping it (onClick) opens an editor.
export const Row = ({ ic, tone, children, onClick, right }) => {
  const tap = onClick ? { role: 'button', tabIndex: 0, onClick, onKeyDown: e => (e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget && (e.preventDefault(), onClick()) } : {};
  return <div className={'it' + (onClick ? ' tap' : '')} {...tap}>{ic && <Badge n={ic} tone={tone} />}{children}{right}{onClick && <I n="right" s={16} className="go" />}</div>;
};
export const Ck = ({ on, part, big, fn, label: l = 'Done' }) => <button type="button" className={'ck' + (big ? ' big' : '') + (on ? ' on' : part ? ' part' : '')} role="checkbox" aria-checked={on ? true : part ? 'mixed' : false} aria-label={l} onClick={e => { e.stopPropagation(); fn(); }}>{on ? <I n="check" s={big ? 20 : 14} /> : part ? <I n="minus" s={14} /> : null}</button>;
export const Empty = ({ ic, children }) => <div className="empty"><I n={ic} s={22} /><span>{children}</span></div>;

// ---------- money typing: live thousands separators, cursor kept in place ----------
export const fmt = s => {
  const raw = s.replace(/[^\d.]/g, ''), k = raw.indexOf('.');
  const i = (k < 0 ? raw : raw.slice(0, k)).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return k < 0 ? i : i + '.' + raw.slice(k + 1).replace(/\./g, '').slice(0, 2);
};
const money = el => {
  const want = el.value.slice(0, el.selectionStart).replace(/,/g, '').length;
  el.value = fmt(el.value);
  let n = 0, p = 0; while (p < el.value.length && n < want) { if (el.value[p] !== ',') n++; p++; }
  el.setSelectionRange(p, p);
};
export const parse = s => { const n = parseFloat(String(s).replace(/,/g, '')); return Number.isNaN(n) ? null : n; };

// ---------- form fields ----------
export const Field = ({ label: l, hint, children, error }) => <div className="fld"><span className="fl">{l}</span>{children}{(error || hint) && <small className={error ? 'err' : ''}>{error || hint}</small>}</div>;

export const Text = ({ value, onChange, placeholder, icon, autoFocus }) =>
  <label className="inp">{icon && <I n={icon} s={18} />}<input value={value} placeholder={placeholder} autoFocus={autoFocus} onChange={e => onChange(e.target.value)} /></label>;

// Money/number field with a unit suffix. Calls onChange(number|null) on every keystroke.
export const Money = ({ value, onChange, placeholder = '0', suffix = 'ETB', plain, autoFocus }) => {
  const ref = useRef();
  useEffect(() => { if (ref.current && document.activeElement !== ref.current) ref.current.value = value == null ? '' : fmt(String(value)); }, [value]);
  return <label className="inp">
    <input ref={ref} className="num" inputMode="decimal" placeholder={placeholder} autoFocus={autoFocus}
      defaultValue={value == null ? '' : fmt(String(value))}
      onInput={e => { if (!plain) money(e.target); else e.target.value = e.target.value.replace(/[^\d.]/g, ''); onChange(parse(e.target.value)); }} />
    {suffix && <span className="sfx">{suffix}</span>}
  </label>;
};

// Inline amount (used in lists): looks like text until you tap it, saves on blur/Enter.
export const Amount = ({ v, on, ph = '0' }) =>
  <label className="amt" onClick={e => e.stopPropagation()}>
    <input key={v} inputMode="decimal" placeholder={ph} defaultValue={v ? fmt(String(v)) : ''}
      onInput={e => money(e.target)} onBlur={e => { const n = parse(e.target.value) || 0; if (n !== (v || 0)) on(n); }}
      onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
    <span>ETB</span>
  </label>;

// Dropdown: a field that opens an inline list (no tiny native picker, works the same on every phone).
export function Select({ value, options, onChange, placeholder = 'Choose…', icon }) {
  const [open, setOpen] = useState(false);
  const box = useRef();
  const opts = options.map(o => (typeof o === 'object' ? o : { v: o, l: o }));
  const cur = opts.find(o => o.v === value);
  useEffect(() => {
    if (!open) return;
    const h = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);
  return <div className={'sel' + (open ? ' open' : '')} ref={box}>
    <button type="button" className="inp selbtn" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)}>
      {(cur?.ic || icon) && <I n={cur?.ic || icon} s={18} />}
      <span className={cur ? '' : 'ph'}>{cur ? cur.l : placeholder}</span>
      <I n="down" s={18} className="chev" />
    </button>
    {open && <div className="opts" role="listbox">{opts.map(o =>
      <button type="button" role="option" aria-selected={o.v === value} key={o.v} className={'opt' + (o.v === value ? ' on' : '')} onClick={() => { onChange(o.v); setOpen(false); }}>
        {o.ic && <I n={o.ic} s={18} />}<span>{o.l}{o.sub && <small>{o.sub}</small>}</span>{o.v === value && <I n="check" s={18} />}
      </button>)}</div>}
  </div>;
}

// Segmented control for 2-4 choices
export const Seg = ({ value, options, onChange, small }) =>
  <div className={'seg' + (small ? ' sm' : '')} role="radiogroup">{options.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return <button type="button" role="radio" aria-checked={v === value} key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>; })}</div>;

// Wrapping pills, single choice (units etc.)
export const Chips = ({ value, options, onChange }) =>
  <div className="chips">{options.map(o => <button type="button" key={o} className={o === value ? 'on' : ''} onClick={() => onChange(o)}>{o}</button>)}</div>;

// Switch row: title + explanation + toggle
export const Toggle = ({ on, onChange, title, sub, ic }) =>
  <button type="button" role="switch" aria-checked={!!on} className={'tgrow' + (on ? ' on' : '')} onClick={() => onChange(!on)}>
    {ic && <Badge n={ic} tone={on ? '' : 'mute'} />}<span>{title}{sub && <small>{sub}</small>}</span><i className="tg"><b /></i>
  </button>;

// Day-of-month picker (pay day)
export const DayGrid = ({ value, onChange, max = 31 }) =>
  <div className="days">{Array.from({ length: max }, (_, i) => i + 1).map(d => <button type="button" key={d} className={d === value ? 'on' : ''} onClick={() => onChange(d)}>{d}</button>)}</div>;

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Month picker (YYYY-MM), opens inline
export function MonthPick({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(+(value || '').slice(0, 4) || new Date().getFullYear());
  return <div>
    <button type="button" className={'inp selbtn' + (open ? ' act' : '')} onClick={() => setOpen(!open)}><I n="calendar" s={18} /><span>{value ? label(value) : 'Pick a month'}</span><I n="down" s={18} className="chev" /></button>
    {open && <div className="cal">
      <div className="hd"><button type="button" className="ic" aria-label="Previous year" onClick={() => setY(y - 1)}><I n="left" s={18} /></button><b>{y}</b><button type="button" className="ic" aria-label="Next year" onClick={() => setY(y + 1)}><I n="right" s={18} /></button></div>
      <div className="gm">{MON.map((n, i) => { const v = `${y}-${p2(i + 1)}`; return <button type="button" key={n} className={'c' + (value === v ? ' on' : '')} onClick={() => { onChange(v); setOpen(false); }}>{n}</button>; })}</div>
    </div>}
  </div>;
}

// Day + time picker. value: 'YYYY-MM-DDTHH:MM' or ''
export function DateTime({ value, onChange, dateOnly, sub }) {
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [y, setY] = useState(now.getFullYear()), [mo, setMo] = useState(now.getMonth());
  const h = value ? value.slice(11, 13) : '09', mi = value ? value.slice(14, 16) : '00';
  const step = d => { const t = new Date(y, mo + d, 1); setY(t.getFullYear()); setMo(t.getMonth()); };
  const first = (new Date(y, mo, 1).getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate();
  const today = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
  const setT = (hh, mm) => onChange(`${value ? value.slice(0, 10) : today}T${hh}:${mm}`);
  const shown = !value ? 'No reminder' : dateOnly ? new Date(value + 'T12:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) : new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  return <div>
    <button type="button" className={'inp selbtn' + (open ? ' act' : '')} onClick={() => setOpen(!open)}><I n={dateOnly ? 'calendar' : 'clock'} s={18} /><span className={value ? '' : 'ph'}>{shown}{sub && <small>{sub}</small>}</span>
      {value && !dateOnly ? <span className="clr" role="button" aria-label="Remove reminder" onClick={e => { e.stopPropagation(); onChange(''); setOpen(false); }}><I n="x" s={16} /></span> : <I n="down" s={18} className="chev" />}</button>
    {open && <div className="cal">
      <div className="hd"><button type="button" className="ic" aria-label="Previous month" onClick={() => step(-1)}><I n="left" s={18} /></button><b>{MON[mo]} {y}</b><button type="button" className="ic" aria-label="Next month" onClick={() => step(1)}><I n="right" s={18} /></button></div>
      <div className="gd">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
        {Array.from({ length: first }, (_, i) => <i key={'b' + i} />)}
        {Array.from({ length: days }, (_, i) => { const v = `${y}-${p2(mo + 1)}-${p2(i + 1)}`; return <button type="button" key={i} className={'c' + (value?.slice(0, 10) === v ? ' on' : '') + (v === today ? ' td' : '')} onClick={() => { if (dateOnly) { onChange(v); setOpen(false); } else onChange(`${v}T${h}:${mi}`); }}>{i + 1}</button>; })}</div>
      {!dateOnly && <div className="tm">
        <Select value={h} options={Array.from({ length: 24 }, (_, i) => p2(i))} onChange={v => setT(v, mi)} />
        <b>:</b>
        <Select value={mi} options={Array.from({ length: 12 }, (_, i) => p2(i * 5))} onChange={v => setT(h, v)} />
        <button type="button" className="sm" onClick={() => setOpen(false)}>Done</button>
      </div>}
    </div>}
  </div>;
}

// Bottom sheet (all add / edit forms live here)
export function Sheet({ open, title, onClose, children, foot }) {
  useEffect(() => {
    if (!open) return;
    const k = e => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', k);
    document.body.classList.add('lock');
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('lock'); };
  }, [open]);
  if (!open) return null;
  return createPortal(<div className="shwrap" onClick={onClose}>
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
      <div className="grab" />
      <div className="shhd"><h3>{title}</h3><button type="button" className="ic" aria-label="Close" onClick={onClose}><I n="x" s={18} /></button></div>
      <div className="shbody">{children}</div>
      {foot && <div className="shft">{foot}</div>}
    </div>
  </div>, document.body);
}

export const Ring = ({ pct, title, sub, tone }) => {
  const r = 30, c = 2 * Math.PI * r, p = Math.max(0, Math.min(100, pct));
  return <div className="ring"><svg width="76" height="76" viewBox="0 0 76 76"><circle cx="38" cy="38" r={r} className="rt" /><circle cx="38" cy="38" r={r} className={'rf ' + (tone || '')} strokeDasharray={`${c * p / 100} ${c}`} transform="rotate(-90 38 38)" /><text x="38" y="43" textAnchor="middle">{Math.round(pct)}%</text></svg><b>{title}</b><small>{sub}</small></div>;
};

// Savings-balance line chart with tap/hover tooltip and markers for events (loan paid off, goal reached)
export function BalanceChart({ data, events = [] }) {
  const [hi, setHi] = useState(null);
  const W = 340, H = 150, pl = 6, pr = 6, pt = 14, pb = 22;
  const vals = data.map(d => d.bal), max = Math.max(1, ...vals) * 1.08;
  const x = i => pl + (data.length < 2 ? 0 : i * (W - pl - pr) / (data.length - 1));
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.bal).toFixed(1)}`).join('');
  const area = `${line}L${x(data.length - 1)},${H - pb}L${x(0)},${H - pb}Z`;
  const evAt = new Set(events.map(e => e.ym));
  const pick = e => { const b = e.currentTarget.getBoundingClientRect(); const px = (e.clientX - b.left) / b.width * W; setHi(Math.max(0, Math.min(data.length - 1, Math.round((px - pl) / ((W - pl - pr) / (data.length - 1)))))); };
  const h = hi != null ? data[hi] : null;
  return <div className="chart">
    <div className="tip">{h ? <><b>{f(h.bal)} ETB</b><small>saved by end of {label(h.ym)}{h.saved ? ` · +${f(h.saved)} that month` : ''}</small></> : <><b>{f(data.at(-1)?.bal)} ETB</b><small>total savings by {label(data.at(-1)?.ym || '')} · tap the chart</small></>}</div>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Projected savings balance by month" onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHi(null)}>
      <defs><linearGradient id="ga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3d9bff" stopOpacity=".35" /><stop offset="1" stopColor="#3d9bff" stopOpacity="0" /></linearGradient></defs>
      {[0.5, 1].map(g => <line key={g} x1={pl} x2={W - pr} y1={y(max / 1.08 * g)} y2={y(max / 1.08 * g)} className="grid" />)}
      <line x1={pl} x2={W - pr} y1={H - pb} y2={H - pb} className="axis" />
      <path d={area} fill="url(#ga)" />
      <path d={line} className="ln" />
      {data.map((d, i) => evAt.has(d.ym) && <circle key={d.ym} cx={x(i)} cy={y(d.bal)} r="5" className="ev" />)}
      {h && <><line x1={x(hi)} x2={x(hi)} y1={pt} y2={H - pb} className="xh" /><circle cx={x(hi)} cy={y(h.bal)} r="5" className="dot" /></>}
      {data.map((d, i) => (i % Math.ceil(data.length / 4) === 0 || i === data.length - 1) && <text key={d.ym} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{short(d.ym)}</text>)}
    </svg>
  </div>;
}

// Monthly bars (single series). Faded bars = forecast months.
export function Bars({ data, unit = 'ETB' }) {
  const [hi, setHi] = useState(null);
  const W = 340, H = 140, pb = 20, pt = 8, max = Math.max(1, ...data.map(d => d.v)) * 1.1, bw = W / data.length;
  const h = hi != null ? data[hi] : null;
  return <div className="chart">
    <div className="tip">{h ? <><b>{f(h.v)} {unit}</b><small>{h.tip}</small></> : <><b>{f(data.reduce((a, d) => a + d.v, 0))} {unit}</b><small>for the year · tap a bar</small></>}</div>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Spending by month" onPointerLeave={() => setHi(null)}>
      <line x1="0" x2={W} y1={H - pb} y2={H - pb} className="axis" />
      {data.map((d, i) => { const bh = (H - pb - pt) * d.v / max; return <g key={i} onPointerEnter={() => setHi(i)} onPointerDown={() => setHi(i)}>
        <rect x={i * bw} y={pt} width={bw} height={H - pb - pt} fill="transparent" />
        <path d={`M${i * bw + 4},${H - pb}v${-Math.max(0, bh - 4)}a4,4 0 0 1 4,-4h${bw - 16}a4,4 0 0 1 4,4v${Math.max(0, bh - 4)}z`} className={'br' + (d.faint ? ' faint' : '') + (hi === i ? ' on' : '')} style={bh < 5 ? { display: 'none' } : null} />
        <text x={i * bw + bw / 2} y={H - 5} textAnchor="middle">{d.l}</text></g>; })}
    </svg>
  </div>;
}

export function useToast() {
  const [t, setT] = useState(null);
  useEffect(() => { if (!t) return; const i = setTimeout(() => setT(null), 2600); return () => clearTimeout(i); }, [t]);
  return [t && <div className="toast" role="status">{t}</div>, setT];
}
