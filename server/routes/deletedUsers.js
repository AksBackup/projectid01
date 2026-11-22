// /api/deleted-users — the "Recently deleted" safety net (see services/recycleBin.js)
const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const admin = require('../firebase');
const bin = require('../services/recycleBin');
const overview = require('../services/usersOverview');

router.use(requireAuth);

// Restoring or purging an account changes the users overview — drop the cached copy after any successful change.
router.use((req, res, next) => {
  if (req.method !== 'GET') res.on('finish', () => { if (res.statusCode < 400) overview.invalidate(); });
  next();
});

const db = () => admin.firestore();
const fail = (res, err) => {
  if (err instanceof bin.BinError) return res.status(err.status).json({ error: err.message });
  console.error('Deleted-users error:', err.message);
  return res.status(500).json({ error: err.message });
};

router.get('/', async (_req, res) => {
  try { res.json({ users: await bin.listBin(db()) }); } catch (e) { fail(res, e); }
});

router.post('/:uid/restore', async (req, res) => {
  try { res.json({ ok: true, ...(await bin.restoreUser(db(), admin, req.params.uid, req.user?.email)) }); } catch (e) { fail(res, e); }
});

// Remove the saved copy for good (the account is then unrecoverable from this panel).
router.delete('/:uid', async (req, res) => {
  try { await bin.purgeBinEntry(db(), req.params.uid); res.json({ ok: true }); } catch (e) { fail(res, e); }
});

module.exports = router;
