// Ethiopian (Ge'ez) calendar <-> Gregorian, via Julian Day Numbers.
// 12 months of 30 days + Pagume (5 days, 6 in the year before a Gregorian leap year).
export const EC_MONTHS = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];
const EPOCH = 1723856; // Amete Mihret era offset (standard algorithm)
const UNIX = 2440588; // JDN of 1970-01-01

const ecToJdn = (y, m, d) => EPOCH + 365 + 365 * (y - 1) + Math.floor(y / 4) + 30 * m + d - 31;
export const jdnToEc = j => {
  const r = (j - EPOCH) % 1461, n = (r % 365) + 365 * Math.floor(r / 1460);
  const y = 4 * Math.floor((j - EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  return { y, m: Math.floor(n / 30) + 1, d: (n % 30) + 1 };
};
const dateToJdn = (y, m, d) => Math.round(Date.UTC(y, m - 1, d) / 864e5) + UNIX;
const jdnToDate = j => { const t = new Date((j - UNIX) * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };

export const toEc = (y, m, d) => jdnToEc(dateToJdn(y, m, d));
export const fromEc = (y, m, d) => jdnToDate(ecToJdn(y, m, d));
export const ecLabel = ({ m, d, y }, withYear) => `${EC_MONTHS[m - 1]} ${d}${withYear ? ', ' + y : ''}`;
export const ecToday = () => { const t = new Date(); return toEc(t.getFullYear(), t.getMonth() + 1, t.getDate()); };

// Ethiopian-calendar paydays that fund Gregorian month ym ('YYYY-MM'). Pagume isn't paid (12 paychecks a year).
// A payday on the 20th-25th can land on the last day of a Gregorian month (e.g. Tir 23 = Jan 31); it then counts for the
// next month, which gives exactly one paycheck per Gregorian month (checked for every pay day, 2026-2030).
// Returns [{ y, m, d (actual Gregorian date), ec, early (paid in the month before) }]
export const ecPayDates = (ym, day) => {
  const [y, m] = ym.split('-').map(Number), last = new Date(y, m, 0).getDate();
  const k = day >= 20 && day <= 25 ? 26 - day : 0, out = [];
  for (let i = 1 - k; i <= last - k; i++) {
    const t = new Date(Date.UTC(y, m - 1, i)), g = { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
    const e = toEc(g.y, g.m, g.d);
    if (e.d === day && e.m <= 12) out.push({ ...g, ec: e, early: g.m !== m });
  }
  return out;
};
