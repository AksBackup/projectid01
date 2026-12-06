// server/routes/screenUsage.js
// GET /api/screen-usage?days=30  — which screens the app's users spend time on, day by day.
//
// The app (pricing server, routes/analytics.js) writes one roll-up document per day per "shard":
//     screenUsageDaily/{YYYY-MM-DD}_{0..7}  ->  { day, screens: { <screen>: { secs, opens, visitors } } }
// and one document per person per day (screenUsageUsers/{day}_{uid}) used only to count active people.
// This route adds the 8 shards of each day together and sends the result as-is; the page does the ranking and the
// "today / last 7 days" maths. Reads are small (8 docs per day) and the answer is cached for a minute.
const express     = require('express');
const router      = express.Router();
const requireAuth = require('../middleware/auth');
const admin       = require('../firebase');

router.use(requireAuth);

const DAY = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });   // same "day" the app server uses (India time)
let cache = { at: 0, days: 0, value: null };

router.get('/', async (req, res) => {
  try {
    const days = Math.max(1, Math.min(60, parseInt(req.query.days, 10) || 30));
    if (cache.value && cache.days === days && Date.now() - cache.at < 60_000) return res.json(cache.value);

    const list = [];
    for (let i = days - 1; i >= 0; i--) list.push(DAY(new Date(Date.now() - i * 86400e3)));
    const db = admin.firestore();

    const [snap, counts] = await Promise.all([
      db.collection('screenUsageDaily').where('day', '>=', list[0]).get(),
      Promise.all(list.map(async (d) => {
        try { return [d, (await db.collection('screenUsageUsers').where('day', '==', d).count().get()).data().count]; }
        catch (_) { return [d, 0]; }
      })),
    ]);

    const byDay = {};
    snap.forEach((doc) => {
      const x = doc.data();
      if (!x.day || !x.screens) return;
      const dst = (byDay[x.day] = byDay[x.day] || {});
      for (const [name, v] of Object.entries(x.screens)) {
        const t = (dst[name] = dst[name] || { secs: 0, opens: 0, visitors: 0 });
        t.secs += Number(v.secs) || 0; t.opens += Number(v.opens) || 0; t.visitors += Number(v.visitors) || 0;
      }
    });

    const value = { days: list, today: list[list.length - 1], byDay, activeUsers: Object.fromEntries(counts), generatedAt: new Date().toISOString() };
    cache = { at: Date.now(), days, value };
    res.json(value);
  } catch (err) {
    console.error('screen-usage error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
