// const express     = require('express');
// const router      = express.Router();
// const requireAuth = require('../middleware/auth');
// const admin       = require('../firebase');

// router.use(requireAuth);

// // ── GET /api/users/debug ────────────────────────────────────────────────────
// router.get('/debug', async (req, res) => {
//   const results = { auth: null, firestore: null, errors: [] };

//   try {
//     const list = await admin.auth().listUsers(5);
//     results.auth = {
//       ok: true,
//       count: list.users.length,
//       sample: list.users.map(u => ({ uid: u.uid, email: u.email })),
//     };
//   } catch (err) {
//     results.auth = { ok: false };
//     results.errors.push(`Auth: ${err.message}`);
//   }

//   try {
//     const snap = await admin.firestore().collection('users').limit(3).get();
//     results.firestore = {
//       ok: true,
//       docCount: snap.size,
//       ids: snap.docs.map(d => d.id),
//     };
//   } catch (err) {
//     results.firestore = { ok: false };
//     results.errors.push(`Firestore: ${err.message}`);
//   }

//   res.json(results);
// });

// // Plan allocation table
// const ALLOC = {
//   basic:    { monthly: 10000,  annual: 10000  },
//   standard: { monthly: 50000,  annual: 55000  },
//   premium:  { monthly: 100000, annual: 105000 },
// };

// // ── GET /api/users ──────────────────────────────────────────────────────────
// router.get('/', async (req, res) => {
//   try {
//     const db = admin.firestore();

//     let authList;
//     try {
//       authList = await admin.auth().listUsers(1000);
//     } catch (authErr) {
//       console.error('Firebase Auth listUsers failed:', authErr.message);
//       return res.status(500).json({
//         error: `Firebase Auth error: ${authErr.message}`,
//       });
//     }

//     const authMap = {};
//     authList.users.forEach(u => {
//       authMap[u.uid] = {
//         uid:         u.uid,
//         email:       u.email || '',
//         displayName: u.displayName || '',
//         photoURL:    u.photoURL || '',
//         createdAt:   u.metadata.creationTime,
//         lastSignIn:  u.metadata.lastSignInTime,
//       };
//     });

//     const userIds = Object.keys(authMap);
//     if (userIds.length === 0) {
//       return res.json({ users: [], total: 0 });
//     }

//     const users = [];
//     const BATCH = 20;

//     for (let i = 0; i < userIds.length; i += BATCH) {
//       const batch = userIds.slice(i, i + BATCH);

//       await Promise.all(batch.map(async uid => {
//         try {
//           const [userSnap, aiSnap] = await Promise.all([
//             db.collection('users').doc(uid).get(),
//             db.collection('users').doc(uid).collection('ai').doc('usage').get(),
//           ]);

//           const userData = userSnap.data() || {};
//           const aiData   = aiSnap.data() || {};

//           // ✅ FIX: subscription is OBJECT inside user doc
//           const subData = userData.subscription || {};

//           // ✅ Plan logic (NOW WORKS CORRECTLY)
//           const plan  = subData.plan  || userData.plan  || 'basic';
//           const cycle = subData.cycle || userData.billingCycle || 'monthly';

//           const allocation = ALLOC[plan]?.[cycle] || 10000;
//           const tokensUsed = aiData.tokensUsedThisMonth ?? aiData.tokensUsedToday ?? 0;
//           const addonLeft  = aiData.addonTokensLeft ?? aiData.addonCreditsLeft ?? 0;
//           const lastReset  = aiData.lastResetMonth ?? '';

//           const tokensLeft = Math.max(0, allocation - tokensUsed);
//           const usagePct   = allocation > 0
//             ? Math.min(100, Math.round((tokensUsed / allocation) * 100))
//             : 0;

//           users.push({
//             ...authMap[uid],

//             // Dart-aligned fields
//             name: userData.name || authMap[uid].displayName || '',
//             avatarUrl: userData.avatarUrl || authMap[uid].photoURL || '',
//             orgName: userData.organizationName || userData.orgName || userData.companyName || '',

//             // subscription data
//             plan,
//             cycle,

//             // usage data
//             allocation,
//             tokensUsed,
//             tokensLeft,
//             addonLeft,
//             usagePct,
//             lastReset,
//           });

//         } catch (docErr) {
//           console.warn(`Firestore read failed for ${uid}:`, docErr.message);

//           users.push({
//             ...authMap[uid],

//             name: authMap[uid].displayName || '',
//             avatarUrl: authMap[uid].photoURL || '',
//             orgName: '',

//             plan: 'basic',
//             cycle: 'monthly',
//             allocation: 10000,
//             tokensUsed: 0,
//             tokensLeft: 10000,
//             addonLeft: 0,
//             usagePct: 0,
//             lastReset: '',
//           });
//         }
//       }));
//     }

//     // sorting (unchanged)
//     const RANK = { premium: 0, standard: 1, basic: 2 };
//     users.sort((a, b) =>
//       (RANK[a.plan] ?? 3) - (RANK[b.plan] ?? 3) ||
//       new Date(b.createdAt) - new Date(a.createdAt)
//     );

//     res.json({ users, total: users.length });

//   } catch (err) {
//     console.error('Users route error:', err);
//     res.status(500).json({ error: err.message });
//   }
// });

// // ── GET /api/users/stats ────────────────────────────────────────────────────
// router.get('/stats', async (req, res) => {
//   try {
//     const db = admin.firestore();

//     let authList;
//     try {
//       authList = await admin.auth().listUsers(1000);
//     } catch (authErr) {
//       return res.json({ total: 0, basic: 0, standard: 0, premium: 0, mrr: 0, totalTokensUsed: 0 });
//     }

//     const uids = authList.users.map(u => u.uid);
//     let basic = 0, standard = 0, premium = 0, totalTokensUsed = 0;

//     const BATCH = 20;

//     for (let i = 0; i < uids.length; i += BATCH) {
//       await Promise.all(uids.slice(i, i + BATCH).map(async uid => {
//         try {
//           const [userSnap, aiSnap] = await Promise.all([
//             db.collection('users').doc(uid).get(),
//             db.collection('users').doc(uid).collection('ai').doc('usage').get(),
//           ]);

//           const userData = userSnap.data() || {};
//           const subData  = userData.subscription || {};

//           const plan = subData.plan || userData.plan || 'basic';

//           if (plan === 'premium') premium++;
//           else if (plan === 'standard') standard++;
//           else basic++;

//           const ai = aiSnap.data() || {};
//           totalTokensUsed += ai.tokensUsedThisMonth ?? ai.tokensUsedToday ?? 0;

//         } catch {
//           basic++;
//         }
//       }));
//     }

//     res.json({
//       total: uids.length,
//       basic,
//       standard,
//       premium,
//       mrr: (standard * 499) + (premium * 999),
//       totalTokensUsed,
//     });

//   } catch (err) {
//     console.error('Stats route error:', err.message);
//     res.status(500).json({ error: err.message });
//   }
// });

// module.exports = router;
// ═══════════════════════════════════════════════════════════════════════════
//  LIVE ROUTES (everything above is the old commented-out version, kept for reference)
// ═══════════════════════════════════════════════════════════════════════════
const express = require('express');
const router = express.Router();
const requireAuth = require('../middleware/auth');
const admin = require('../firebase');
const { purgeEmployee } = require('../services/employeeCleanup');
const recycleBin = require('../services/recycleBin');
const overview = require('../services/usersOverview');

router.use(requireAuth);

// Keep the shared users overview (services/usersOverview.js) in step with changes made through this panel:
// a successful change to one login refreshes just that login's row; deleting a whole login drops the cache.
router.use((req, res, next) => {
  if (req.method === 'GET') return next();
  const parts = req.path.split('/').filter(Boolean);
  const uid = parts[0] || '';
  const wholeUser = req.method === 'DELETE' && parts.length === 1;
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    if (!uid || wholeUser) overview.invalidate();
    else refreshCachedRow(uid);
  });
  next();
});

const db = () => admin.firestore();
const PLANS = ['basic', 'standard', 'premium'];
const CYCLES = ['monthly', 'quarterly', 'annual'];

const TOKEN_FALLBACK = { basic_tokens_limit: 10000, standard_tokens_limit: 50000, premium_tokens_limit: 200000 };
const IMAGE_FALLBACK = { basic_images: 0, standard_images: 20, premium_images: 100 };

// Same limit tables the payment server enforces (ai_limits/config + config/ai_limits), not a hard-coded copy.
async function getLimits() {
  const [t, i] = await Promise.all([
    db().collection('ai_limits').doc('config').get().catch(() => null),
    db().collection('config').doc('ai_limits').get().catch(() => null),
  ]);
  return {
    tokens: { ...TOKEN_FALLBACK, ...(t && t.exists ? t.data() : {}) },
    images: { ...IMAGE_FALLBACK, ...(i && i.exists ? i.data() : {}) },
  };
}

const toDate = (v) => (v && typeof v.toDate === 'function' ? v.toDate() : (v ? new Date(v) : null));

// The plan an organisation is on RIGHT NOW (an expired / inactive paid plan counts as basic,
// exactly like the app and the payment server do), plus any admin-set special plan + custom limits.
function effectiveSub(u) {
  const s = u.subscription || {};
  const stored = PLANS.includes(s.plan) ? s.plan : (PLANS.includes(u.plan) ? u.plan : 'basic');
  const expiresAt = toDate(s.expiresAt);
  const hasSub = !!u.subscription;
  const expired = stored !== 'basic' && hasSub &&
    (s.active !== true || (expiresAt && expiresAt.getTime() <= Date.now()));
  const num = (v) => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
  return {
    plan: expired ? 'basic' : stored,
    storedPlan: stored,
    cycle: CYCLES.includes(s.cycle) ? s.cycle : (u.billingCycle || 'monthly'),
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    expired: !!expired,
    active: s.active === true,
    special: s.specialPlanName || '',
    source: s.source || (hasSub && stored !== 'basic' ? 'payment' : ''),
    note: s.adminNote || '',
    custom: { aiTokens: num(s.customLimits?.aiTokens), images: num(s.customLimits?.images) },
  };
}

function tokenAllocation(sub, limits) {
  if (sub.custom.aiTokens !== null && !sub.expired) return sub.custom.aiTokens;
  const base = limits.tokens[`${sub.plan}_tokens_limit`] ?? limits.tokens.basic_tokens_limit;
  if (sub.cycle === 'annual' && sub.plan === 'standard') return Math.floor(base * 1.1);
  if (sub.cycle === 'annual' && sub.plan === 'premium') return Math.floor(base * 1.05);
  return Number(base) || 0;
}

function imageAllocation(sub, limits) {
  if (sub.custom.images !== null && !sub.expired) return sub.custom.images;
  return Number(limits.images[`${sub.plan}_images`]) || 0;
}

// Plan + usage of one ORGANISATION (an owner's doc).
async function orgParts(uid, userData, limits) {
  const aiSnap = await db().collection('users').doc(uid).collection('ai').doc('usage').get().catch(() => null);
  const ai = aiSnap && aiSnap.exists ? aiSnap.data() : {};
  const sub = effectiveSub(userData);
  const allocation = tokenAllocation(sub, limits);
  const tokensUsed = ai.tokensUsedThisMonth ?? ai.tokensUsedToday ?? 0;
  const imageLimit = imageAllocation(sub, limits);
  return {
    ai, sub, allocation, tokensUsed,
    tokensLeft: Math.max(0, allocation - tokensUsed),
    addonLeft: userData.addonTokens ?? ai.addonTokensLeft ?? ai.addonCreditsLeft ?? 0,
    usagePct: allocation > 0 ? Math.min(100, Math.round((tokensUsed / allocation) * 100)) : 0,
    lastReset: ai.lastResetMonth ?? '',
    imagesUsed: ai.imageGensThisMonth ?? 0,
    imageLimit,
  };
}

// One row, used by both the list and the details view. `ownerCache` avoids re-reading a company
// once per employee.
async function buildRow(uid, authUser, limits, ownerCache) {
  const snap = await db().collection('users').doc(uid).get();
  const hasProfile = snap.exists;
  const u = hasProfile ? snap.data() : {};
  const role = u.role || (hasProfile ? 'user' : '');
  const isEmployee = role === 'employee' && !!u.adminId;

  let orphan = !hasProfile;
  let parts; let ownerData = u; let orgName = u.organizationName || u.orgName || u.companyName || '';
  if (isEmployee) {
    if (!ownerCache.has(u.adminId)) {
      ownerCache.set(u.adminId, (async () => {
        const o = await db().collection('users').doc(u.adminId).get();
        return o.exists ? { data: o.data(), parts: await orgParts(u.adminId, o.data(), limits) } : null;
      })());
    }
    const owner = await ownerCache.get(u.adminId);
    // An "employee" whose company, or whose record inside that company, no longer exists is a leftover.
    const rec = owner ? await db().collection('users').doc(u.adminId).collection('employees').doc(uid).get() : null;
    if (!owner || !rec.exists) orphan = true;
    ownerData = owner ? owner.data : {};
    parts = owner ? owner.parts : await orgParts(uid, u, limits);
    orgName = orgName || ownerData.organizationName || '';
  } else {
    parts = await orgParts(uid, u, limits);
  }

  return {
    uid,
    email: authUser.email || '',
    displayName: authUser.displayName || '',
    photoURL: authUser.photoURL || '',
    disabled: !!authUser.disabled,
    createdAt: authUser.metadata?.creationTime || authUser.createdAt || '',
    lastSignIn: authUser.metadata?.lastSignInTime || authUser.lastSignIn || '',
    providerData: authUser.providerData || [],

    name: u.name || authUser.displayName || '',
    avatarUrl: u.avatarUrl || authUser.photoURL || '',
    orgName,
    organizationName: orgName,
    role: role || 'user',
    adminId: u.adminId || '',
    isEmployee,
    hasProfile,
    orphan,

    plan: parts.sub.plan,
    cycle: parts.sub.cycle,
    specialPlan: parts.sub.special,
    planSource: parts.sub.source,
    planExpiresAt: parts.sub.expiresAt,
    planExpired: parts.sub.expired,
    customLimits: parts.sub.custom,
    planNote: parts.sub.note,

    allocation: parts.allocation,
    tokensUsed: parts.tokensUsed,
    tokensLeft: parts.tokensLeft,
    addonLeft: parts.addonLeft,
    usagePct: parts.usagePct,
    lastReset: parts.lastReset,
    imagesUsed: parts.imagesUsed,
    imageLimit: parts.imageLimit,

    restricted: !!u.restricted,
    restrictionReason: u.restrictionReason || '',
    _raw: u,
    _ai: parts.ai,
  };
}

async function getUserBundle(uid) {
  const [authUser, limits] = await Promise.all([admin.auth().getUser(uid), getLimits()]);
  const row = await buildRow(uid, authUser, limits, new Map());
  const { _raw, _ai, ...rest } = row;
  return {
    ...rest,
    subscription: {
      active: !row.planExpired,
      cycle: row.cycle,
      expiresAt: row.planExpiresAt,
      plan: row.plan,
      specialPlan: row.specialPlan,
      source: row.planSource,
    },
    firestore: _raw,
    ai: _ai,
  };
}

// Firebase returns logins in pages of up to 1000; read them all (the first page alone would silently drop the rest).
async function listAllAuthUsers(max = 20000) {
  const users = [];
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken && users.length < max);
  return { users };
}

// A login with no app profile (the "leftover" accounts) can still be given a plan or services: the profile is
// created first, with the same fields the app itself writes at sign-up (name, email, organizationName, role,
// authProvider, createdAt), plus createdByAdmin so it is traceable. Without a profile the app would remove the
// login the next time that person tries to sign in ("No account found — sign up first").
async function ensureProfile(uid) {
  const ref = db().collection('users').doc(uid);
  const snap = await ref.get();
  if (snap.exists) return { ref, data: snap.data(), created: false };
  let au;
  try { au = await admin.auth().getUser(uid); }
  catch (e) {
    if (e.code === 'auth/user-not-found') { const err = new Error('No login or profile found for this user.'); err.status = 404; throw err; }
    throw e;
  }
  const providers = (au.providerData || []).map(p => p.providerId);
  const data = {
    name: au.displayName || (au.email ? au.email.split('@')[0] : 'User'),
    email: au.email || '',
    organizationName: 'My Company',
    role: 'admin',
    authProvider: providers.includes('google.com') ? 'google.com' : 'password',
    ...(au.photoURL ? { avatarUrl: au.photoURL } : {}),
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    createdByAdmin: true,
  };
  await ref.set(data);
  return { ref, data, created: true };
}

// GET /api/users/debug
router.get('/debug', async (req, res) => {
  const results = { auth: null, firestore: null, errors: [] };
  try {
    const list = await admin.auth().listUsers(5);
    results.auth = { ok: true, count: list.users.length, sample: list.users.map(u => ({ uid: u.uid, email: u.email })) };
  } catch (err) { results.auth = { ok: false }; results.errors.push(`Auth: ${err.message}`); }
  try {
    const snap = await db().collection('users').limit(3).get();
    results.firestore = { ok: true, docCount: snap.size, ids: snap.docs.map(d => d.id) };
  } catch (err) { results.firestore = { ok: false }; results.errors.push(`Firestore: ${err.message}`); }
  res.json(results);
});

// Re-reads ONE login (about 4 reads) and swaps its row in the cached overview. Employees inherit their company's
// plan, so changing a company's plan updates their rows when the cache next refreshes (or on "Refresh").
async function refreshCachedRow(uid) {
  if (!overview.has()) return;
  try {
    let authUser;
    try { authUser = await admin.auth().getUser(uid); }
    catch (e) { overview.invalidate(); return; }
    overview.setRow(uid, await buildRow(uid, authUser, await getLimits(), new Map()));
  } catch { overview.invalidate(); }
}

// Every login in Firebase Authentication, with its plan + usage. Built once and shared by the list and the stats
// (services/usersOverview.js) — this is the expensive part (~2 Firestore reads per login).
async function buildAllRows() {
  let authList;
  try { authList = await listAllAuthUsers(); }
  catch (authErr) {
    console.error('Firebase Auth listUsers failed:', authErr.message);
    throw Object.assign(new Error(`Firebase Auth error: ${authErr.message}`), { authFailed: true });
  }
  if (!authList.users.length) return [];

  const limits = await getLimits();
  const ownerCache = new Map();
  const rows = [];
  const BATCH = 20;
  for (let i = 0; i < authList.users.length; i += BATCH) {
    await Promise.all(authList.users.slice(i, i + BATCH).map(async (au) => {
      try { rows.push(await buildRow(au.uid, au, limits, ownerCache)); }
      catch (e) {
        console.warn(`Row build failed for ${au.uid}:`, e.message);
        rows.push({
          uid: au.uid, email: au.email || '', displayName: au.displayName || '', photoURL: au.photoURL || '',
          disabled: !!au.disabled, createdAt: au.metadata.creationTime, lastSignIn: au.metadata.lastSignInTime,
          name: au.displayName || '', orgName: '', role: 'user', hasProfile: false, orphan: true,
          plan: 'basic', cycle: 'monthly', allocation: 0, tokensUsed: 0, tokensLeft: 0, addonLeft: 0,
          usagePct: 0, lastReset: '', imagesUsed: 0, imageLimit: 0, restricted: false, restrictionReason: '',
        });
      }
    }));
  }
  return rows;
}

// GET /api/users
//   Every login in Firebase Authentication is listed. Ones with no app profile (or "employees" whose company /
//   employee record is gone) are flagged `orphan` so the panel can label them — they stay fully manageable
//   (view, restrict, delete, assign a plan). ?hideLeftovers=1 hides the flagged ones.
//   Served from the shared overview (cached for a few minutes); ?fresh=1 (the Refresh button) rebuilds it.
router.get('/', async (req, res) => {
  try {
    const hideLeftovers = req.query.hideLeftovers === '1';
    let entry;
    try { entry = await overview.get(buildAllRows, { fresh: req.query.fresh === '1' }); }
    catch (err) {
      if (err.authFailed) return res.status(500).json({ error: err.message });
      throw err;
    }
    const rows = entry.rows;
    const orphanCount = rows.filter(r => r.orphan).length;
    const users = rows
      .filter(r => !hideLeftovers || !r.orphan)
      .map(({ _raw, _ai, ...r }) => r);

    const RANK = { premium: 0, standard: 1, basic: 2 };
    users.sort((a, b) =>
      (RANK[a.plan] ?? 3) - (RANK[b.plan] ?? 3) ||
      new Date(b.createdAt) - new Date(a.createdAt));

    res.json({ users, total: users.length, orphanCount, cachedAt: new Date(entry.at).toISOString() });
  } catch (err) {
    console.error('Users route error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/stats  (orphans and employees are not customers, so they are not counted)
//   Computed from the same shared overview as the list — no separate pass over every login.
router.get('/stats', async (req, res) => {
  try {
    let entry;
    try { entry = await overview.get(buildAllRows, { fresh: req.query.fresh === '1' }); }
    catch (err) {
      if (err.authFailed) return res.json({ total: 0, basic: 0, standard: 0, premium: 0, mrr: 0, totalTokensUsed: 0 });
      throw err;
    }
    let basic = 0, standard = 0, premium = 0, totalTokensUsed = 0, total = 0;
    for (const r of entry.rows) {
      if (!r.hasProfile || r.role === 'employee') continue;   // leftover login / belongs to a company, not a customer
      total++;
      if (r.plan === 'premium') premium++;
      else if (r.plan === 'standard') standard++;
      else basic++;
      totalTokensUsed += r.tokensUsed || 0;
    }
    res.json({ total, basic, standard, premium, mrr: (standard * 499) + (premium * 999), totalTokensUsed });
  } catch (err) {
    console.error('Stats route error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/users/:uid
router.get('/:uid', async (req, res) => {
  try {
    res.json({ user: await getUserBundle(req.params.uid) });
  } catch (err) {
    console.error('User details error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/users/:uid/restrict
router.patch('/:uid/restrict', async (req, res) => {
  try {
    const { restricted, reason = '' } = req.body;
    const uid = req.params.uid;
    await admin.auth().updateUser(uid, { disabled: !!restricted });
    const profRef = db().collection('users').doc(uid);
    // A login with no app profile is restricted by disabling the login only — writing here would create a
    // half-empty profile document.
    if ((await profRef.get()).exists) {
      await profRef.set({
        restricted: !!restricted,
        restrictionReason: reason,
        restrictedAt: restricted ? admin.firestore.FieldValue.serverTimestamp() : null,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    }
    res.json({ ok: true, uid, restricted: !!restricted });
  } catch (err) {
    console.error('Restrict user error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/users/:uid/plan ───────────────────────────────────────────────
// Manually set a company's plan. Writes the SAME users/{uid}.subscription object the app and the
// payment server already read, so it takes effect immediately everywhere:
//   plan            basic | standard | premium  (which features/limits tier it behaves as)
//   specialPlanName optional label for a custom/"special" plan, e.g. "Enterprise Gold"
//   expiresAt       ISO date, or empty = never expires
//   aiTokenLimit    monthly AI tokens for THIS company (empty = use the plan's normal limit)
//   imageLimit      Image Studio images per month for THIS company (empty = use the plan's normal limit)
//   resetUsage      also zero this month's token + image counters
router.put('/:uid/plan', async (req, res) => {
  try {
    const uid = req.params.uid;
    const b = req.body || {};
    const FV = admin.firestore.FieldValue;

    if (!PLANS.includes(b.plan)) return res.status(400).json({ error: 'plan must be basic, standard or premium.' });
    const cycle = CYCLES.includes(b.cycle) ? b.cycle : 'monthly';

    const userRef = db().collection('users').doc(uid);
    const peek = await userRef.get();
    if (peek.exists && peek.data().role === 'employee') {
      return res.status(400).json({ error: 'Employees use their company\'s plan — set the plan on the company admin account.' });
    }

    let expiresAt = null;
    if (b.expiresAt !== undefined && b.expiresAt !== null && b.expiresAt !== '' && b.expiresAt !== 'never') {
      const d = new Date(b.expiresAt);
      if (isNaN(d.getTime())) return res.status(400).json({ error: 'Invalid expiry date.' });
      if (b.plan !== 'basic' && d.getTime() <= Date.now()) {
        return res.status(400).json({ error: 'Expiry date must be in the future.' });
      }
      // Valid through the END of the chosen day.
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(b.expiresAt))) d.setUTCHours(23, 59, 59, 0);
      expiresAt = d;
    }

    const optInt = (v, name) => {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) { const e = new Error(`${name} must be a whole number of 0 or more (leave empty for the plan default).`); e.status = 400; throw e; }
      return n;
    };
    const aiTokens = optInt(b.aiTokenLimit, 'AI token limit');
    const images = optInt(b.imageLimit, 'Image limit');

    const sub = {
      plan: b.plan,
      cycle,
      active: true,
      purchasedAt: FV.serverTimestamp(),
      expiresAt: expiresAt ? admin.firestore.Timestamp.fromDate(expiresAt) : null,
      source: 'admin',
      specialPlanName: String(b.specialPlanName || '').trim().slice(0, 60),
      adminNote: String(b.note || '').trim().slice(0, 300),
      adminUpdatedBy: req.user?.email || 'admin',
      adminUpdatedAt: FV.serverTimestamp(),
    };
    const customLimits = {};
    if (aiTokens !== null) customLimits.aiTokens = aiTokens;
    if (images !== null) customLimits.images = images;
    if (Object.keys(customLimits).length) sub.customLimits = customLimits;

    // Everything is validated: now (and only now) give a profile-less login its profile, then the plan.
    const { created: profileCreated } = await ensureProfile(uid);
    await userRef.update({ subscription: sub });   // replaces the whole object: no stale payment ids / limits

    if (b.resetUsage === true) {
      const n = new Date();
      await userRef.collection('ai').doc('usage').set({
        tokensUsedThisMonth: 0, imageGensThisMonth: 0,
        lastResetMonth: `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`,
        updatedAt: FV.serverTimestamp(),
      }, { merge: true });
    }

    res.json({ ok: true, uid, profileCreated, user: await getUserBundle(uid) });
  } catch (err) {
    if (err.status === 400 || err.status === 404) return res.status(err.status).json({ error: err.message });
    console.error('Set plan error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:uid/plan — put the company back on the free Basic plan (clears special plan + custom limits).
router.delete('/:uid/plan', async (req, res) => {
  try {
    const uid = req.params.uid;
    const userRef = db().collection('users').doc(uid);
    if (!(await userRef.get()).exists) return res.status(404).json({ error: 'This login has no profile yet, so there is no plan to reset.' });
    await userRef.update({
      subscription: {
        plan: 'basic', cycle: 'monthly', active: true, expiresAt: null, source: 'admin',
        adminUpdatedBy: req.user?.email || 'admin',
        adminUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
      },
    });
    res.json({ ok: true, uid, user: await getUserBundle(uid) });
  } catch (err) {
    console.error('Reset plan error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── Manually assign add-on services (Website Studio, App Studio, WhatsApp Automation, Astric Voice) ──
// Writes the same documents the payment server writes when the customer buys them (see services/serviceGrants.js).
const grants = require('../services/serviceGrants');

async function requireCompany(uid) {
  const snap = await db().collection('users').doc(uid).get();
  if (snap.exists) {
    if (snap.data().role === 'employee') throw new grants.GrantError('Employees use their company\'s services — assign them on the company admin account.');
    return;
  }
  // No profile: fine (the "leftover" logins) as long as the login itself exists. Nothing is created here.
  try { await admin.auth().getUser(uid); }
  catch (e) { if (e.code === 'auth/user-not-found') throw new grants.GrantError('No login or profile found for this user.', 404); throw e; }
}
const sendGrantError = (res, err) => {
  if (err instanceof grants.GrantError) return res.status(err.status).json({ error: err.message });
  console.error('Service grant error:', err.message);
  return res.status(500).json({ error: err.message });
};

// GET /api/users/:uid/services  — current state of all four services
router.get('/:uid/services', async (req, res) => {
  try { await requireCompany(req.params.uid); res.json({ services: await grants.readServices(db(), req.params.uid) }); }
  catch (err) { sendGrantError(res, err); }
});

// PUT /api/users/:uid/services/:service   service = website | app | whatsapp | voice
//   website|app : { tier } | { tokens, mode: 'add'|'set' }
//   whatsapp    : { plan: 'monthly'|'annual', expiresAt? }
//   voice       : { minutes (+add / -remove), trialClaimed? }
router.put('/:uid/services/:service', async (req, res) => {
  try {
    const { uid, service } = req.params;
    const by = req.user?.email || 'admin';
    await requireCompany(uid);
    let result;
    if (service === 'website' || service === 'app') result = await grants.grantCredits(db(), admin, uid, service, req.body || {}, by);
    else if (service === 'whatsapp') result = await grants.grantWhatsapp(db(), admin, uid, req.body || {}, by);
    else if (service === 'voice') result = await grants.adjustVoice(db(), admin, uid, req.body || {}, by);
    else return res.status(400).json({ error: 'Unknown service.' });
    await ensureProfile(uid);        // after a successful assignment, make sure the account is a real one (see ensureProfile)
    res.json({ ok: true, result, services: await grants.readServices(db(), uid) });
  } catch (err) { sendGrantError(res, err); }
});

// DELETE /api/users/:uid/services/whatsapp — switch the WhatsApp Automation subscription off
router.delete('/:uid/services/whatsapp', async (req, res) => {
  try {
    await requireCompany(req.params.uid);
    await grants.revokeWhatsapp(db(), admin, req.params.uid, req.user?.email || 'admin');
    res.json({ ok: true, services: await grants.readServices(db(), req.params.uid) });
  } catch (err) { sendGrantError(res, err); }
});

// DELETE /api/users/:uid
//   • An EMPLOYEE is removed everywhere: login, profile, the company's employee record, chat rooms/DMs,
//     lead + customer owners, task assignees, file shares.
//   • A COMPANY ADMIN takes all of its employees (logins + data) with it, so no one is left orphaned.
router.delete('/:uid', async (req, res) => {
  try {
    const uid = req.params.uid;
    const d = db();
    const userRef = d.collection('users').doc(uid);
    const snap = await userRef.get();
    const u = snap.exists ? snap.data() : {};
    const recursive = async (ref) => (typeof d.recursiveDelete === 'function' ? d.recursiveDelete(ref) : ref.delete());
    const dropAuth = (id) => admin.auth().deleteUser(id).catch(err => console.warn('Auth delete skipped/failed:', err.message));
    // Safety net: save a restorable copy of every login about to be removed (see services/recycleBin.js).
    // If the copy can't be saved, nothing is deleted.
    const by = req.user?.email || 'admin';
    const save = (id, extra) => recycleBin.snapshotUser(d, admin, id, by, extra);

    if (u.role === 'employee' && u.adminId) {
      await save(uid);
      await dropAuth(uid);
      await d.collection('users').doc(u.adminId).collection('employees').doc(uid).delete().catch(() => {});
      await purgeEmployee(u.adminId, uid, { name: u.name || '' });
    } else {
      const ids = new Set();
      (await userRef.collection('employees').select().get()).forEach(x => ids.add(x.id));
      (await d.collection('users').where('adminId', '==', uid).select().get()).forEach(x => ids.add(x.id));
      for (const id of ids) await save(id, { withOwner: uid });
      await save(uid);
      for (const id of ids) { await dropAuth(id); await recursive(d.collection('users').doc(id)); }
      await dropAuth(uid);
      await userRef.collection('ai').doc('usage').delete().catch(() => {});
      await recursive(userRef);
    }
    res.json({ ok: true, uid });
  } catch (err) {
    console.error('Delete user error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
