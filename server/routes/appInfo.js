/**
 * /api/app-info
 *
 * The details shown on the app's Profile → About page (name, version, developer, release date, description,
 * "what's new"). Stored in Firestore `app_config/about`; the Flutter app listens to that document, so a change
 * made here shows up in the app within about a second.
 *
 * Any field left empty is simply not stored, and the app falls back to the value built into it.
 * The Admin SDK writes the document, so the Firestore rules only need to let signed-in app users READ it.
 */

const express     = require('express');
const router      = express.Router();
const requireAuth = require('../middleware/auth');
const admin       = require('../firebase');

router.use(requireAuth);

// field → max length
const TEXT_FIELDS = {
  app_name:    60,
  version:     30,
  released:    40,
  developer:   80,
  description: 600,
};
const MAX_ITEMS    = 12;
const MAX_ITEM_LEN = 200;

const aboutDoc = () => admin.firestore().collection('app_config').doc('about');

// ── GET /api/app-info ─────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const snap = await aboutDoc().get();
    const data = snap.exists ? snap.data() : {};
    const info = {};
    for (const k of Object.keys(TEXT_FIELDS)) {
      if (typeof data[k] === 'string') info[k] = data[k];
    }
    if (Array.isArray(data.whats_new)) info.whats_new = data.whats_new.filter(x => typeof x === 'string');
    return res.json({ info, updatedBy: data.updatedBy || null });
  } catch (err) {
    console.error('App info read error:', err.message);
    return res.json({ info: {} });   // the page still works with blank fields
  }
});

// ── PUT /api/app-info ─────────────────────────────────────────────────────────
router.put('/', async (req, res) => {
  const FV = admin.firestore.FieldValue;
  const update = {};

  for (const [key, max] of Object.entries(TEXT_FIELDS)) {
    if (req.body[key] === undefined) continue;
    const v = String(req.body[key]).trim();
    if (v.length > max) {
      return res.status(400).json({ error: `${key} must be ${max} characters or fewer.` });
    }
    update[key] = v === '' ? FV.delete() : v;   // empty → the app uses its built-in value
  }

  if (req.body.whats_new !== undefined) {
    if (!Array.isArray(req.body.whats_new)) {
      return res.status(400).json({ error: 'whats_new must be a list of lines.' });
    }
    const items = req.body.whats_new.map(x => String(x).trim()).filter(Boolean);
    if (items.length > MAX_ITEMS) {
      return res.status(400).json({ error: `Add at most ${MAX_ITEMS} "what's new" lines.` });
    }
    if (items.some(x => x.length > MAX_ITEM_LEN)) {
      return res.status(400).json({ error: `Each "what's new" line must be ${MAX_ITEM_LEN} characters or fewer.` });
    }
    update.whats_new = items.length ? items : FV.delete();
  }

  if (Object.keys(update).length === 0) {
    return res.status(400).json({ error: 'Nothing to update.' });
  }

  update.updatedBy = req.user?.email || 'admin';
  update.updatedAt = FV.serverTimestamp();

  try {
    await aboutDoc().set(update, { merge: true });
    return res.json({ success: true });
  } catch (err) {
    console.error('App info write error:', err.message);
    return res.status(500).json({ error: `Could not save: ${err.message}` });
  }
});

module.exports = router;
