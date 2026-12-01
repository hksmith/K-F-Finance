import { useState, useEffect, useCallback, useRef } from 'react';
export const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const wr = (k, v) => localStorage.setItem(k, JSON.stringify(v));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
const apply = (d, o) => { const t = { ...(d[o.type] || {}) }; if (o.deleted) delete t[o.id]; else t[o.id] = o.data; return { ...d, [o.type]: t }; };

// Local-first: every change is saved on the phone + queued; queue is sent when online, then emptied.
export function useData() {
  const [docs, setDocs] = useState(() => rd('kf_cache', {}));
  const [pending, setPending] = useState(() => rd('kf_queue', []).length);
  const busy = useRef(false);

  const sync = useCallback(async () => {
    if (busy.current || !navigator.onLine) return;
    busy.current = true;
    let again = false;
    try {
      const ops = rd('kf_queue', []);
      const res = await fetch(API + '/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) });
      if (!res.ok) throw new Error('sync failed');
      const { state } = await res.json();
      const left = rd('kf_queue', []).slice(ops.length); // changes made during the request
      wr('kf_queue', left); setPending(left.length);
      let next = state;
      for (const o of left) next = apply(next, o);
      wr('kf_cache', next); setDocs(next);
      again = left.length > 0;
    } catch { /* offline or server asleep: retry later */ }
    busy.current = false;
    if (again) setTimeout(sync, 300);
  }, []);

  const enqueue = op => {
    op.ts = Date.now();
    wr('kf_queue', [...rd('kf_queue', []), op]); setPending(p => p + 1);
    setDocs(d => { const n = apply(d, op); wr('kf_cache', n); return n; });
    sync();
  };
  useEffect(() => {
    sync();
    const i = setInterval(sync, 20000);
    addEventListener('online', sync);
    return () => { clearInterval(i); removeEventListener('online', sync); };
  }, [sync]);

  return { docs, pending, put: (type, id, data) => enqueue({ type, id, data }), del: (type, id) => enqueue({ type, id, deleted: true }) };
}
