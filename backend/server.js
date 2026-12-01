import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import webpush from 'web-push';

const { MONGODB_URI, PORT = 5000, CLIENT_ORIGIN, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = 'mailto:you@example.com' } = process.env;
if (VAPID_PUBLIC_KEY) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

// One generic collection: type = month | loan | saving | cat | grocerytpl | todo
const docSchema = new mongoose.Schema({ type: String, id: String, data: mongoose.Schema.Types.Mixed, updatedAt: { type: Number, default: 0 }, notified: Boolean });
docSchema.index({ type: 1, id: 1 }, { unique: true });
const Doc = mongoose.model('Doc', docSchema);
const Sub = mongoose.model('Sub', new mongoose.Schema({ user: String, sub: Object }));

const app = express();
app.use(cors({ origin: CLIENT_ORIGIN ? CLIENT_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_, r) => r.json({ ok: true }));
app.get('/api/push/key', (_, r) => r.json({ key: VAPID_PUBLIC_KEY }));
app.post('/api/push/subscribe', async (q, r) => {
  const { user, sub } = q.body;
  await Sub.updateOne({ 'sub.endpoint': sub.endpoint }, { user, sub }, { upsert: true });
  r.json({ ok: true });
});

// Push queued offline changes (last write wins), get the full state back
app.post('/api/sync', async (q, r) => {
  try {
    for (const o of q.body.ops || []) {
      const cur = await Doc.findOne({ type: o.type, id: o.id });
      if (cur && cur.updatedAt > o.ts) continue;
      if (o.deleted) { await Doc.deleteOne({ type: o.type, id: o.id }); continue; }
      const set = { data: o.data, updatedAt: o.ts };
      if (o.type === 'todo' && cur?.data?.remindAt !== o.data.remindAt) set.notified = false;
      await Doc.updateOne({ type: o.type, id: o.id }, set, { upsert: true });
    }
    const state = {};
    for (const d of await Doc.find().lean()) (state[d.type] ||= {})[d.id] = d.data;
    r.json({ state });
  } catch (e) { r.status(500).json({ error: e.message }); }
});

// Reminder scheduler: push goes to the person the to-do is assigned to
async function remind() {
  const due = await Doc.find({ type: 'todo', 'data.remindAt': { $lte: Date.now() }, 'data.done': { $ne: true }, notified: { $ne: true } });
  for (const d of due) {
    for (const s of await Sub.find({ user: d.data.to }))
      webpush.sendNotification(s.sub, JSON.stringify({ title: '⏰ K&F To-do', body: d.data.text }))
        .catch(e => e.statusCode === 410 && Sub.deleteOne({ _id: s._id }));
    await Doc.updateOne({ _id: d._id }, { notified: true });
  }
}

mongoose.connect(MONGODB_URI).then(() => {
  app.listen(PORT, () => console.log('K&F API on', PORT));
  if (VAPID_PUBLIC_KEY) setInterval(() => remind().catch(console.error), 30000);
});
