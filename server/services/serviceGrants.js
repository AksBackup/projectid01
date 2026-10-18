// server/services/serviceGrants.js
//
// Manually assign the add-on services a customer normally buys, from the admin panel:
//   Website Studio, App Studio  -> credits   users/{org}/websiteStudio|appStudio/credits  { tokensRemaining, purchased }
//   WhatsApp Automation         -> subscription users/{org}/whatsapp/subscription { plan, status, expiresAt(ISO) }
//   Astric Voice                -> minutes      users/{org}/voice/wallet { minutesPurchased, minutesUsed, trialClaimed }
//
// These write EXACTLY the documents the payment server's fulfilment code writes
// (pricing/routes/website-credits.js, app-credits.js, whatsapp-subscription.js, voice-minutes.js), so the app and
// the voice backend can't tell a granted service from a purchased one. Every change is also recorded in
// users/{org}/admin_grants for an audit trail.
'use strict';

// Token budgets per tier. MUST match the payment server (pricing/routes/website-credits.js TIERS and
// pricing/services/appTiers.js) — a tier here grants the same budget as buying it.
const TIERS = {
  website: { trial: 1000, standard: 4500, pro: 9000 },
  app:     { trial: 2000, standard: 6000, pro: 12000 },
};
const WA_PLANS = { monthly: 1, annual: 12 };   // plan -> months
const MAX_AMOUNT = 100_000_000;

class GrantError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

const userRef = (db, uid) => db.collection('users').doc(uid);
const creditsRef = (db, uid, service) => userRef(db, uid).collection(service === 'website' ? 'websiteStudio' : 'appStudio').doc('credits');
const waRef = (db, uid) => userRef(db, uid).collection('whatsapp').doc('subscription');
const walletRef = (db, uid) => userRef(db, uid).collection('voice').doc('wallet');

function wholeNumber(v, name, { min = 0, allowNegative = false } = {}) {
  const n = Number(v);
  if (v === '' || v === null || v === undefined || !Number.isInteger(n)) throw new GrantError(`${name} must be a whole number.`);
  if (!allowNegative && n < min) throw new GrantError(`${name} must be ${min} or more.`);
  if (Math.abs(n) > MAX_AMOUNT) throw new GrantError(`${name} is too large.`);
  return n;
}

/** Current state of all four services, for the admin panel. */
async function readServices(db, uid) {
  const [web, app, wa, wallet] = await Promise.all([
    creditsRef(db, uid, 'website').get(), creditsRef(db, uid, 'app').get(), waRef(db, uid).get(), walletRef(db, uid).get(),
  ]);
  const credit = (s) => ({ unlocked: s.exists, tokensRemaining: s.exists ? Number(s.data().tokensRemaining || 0) : 0 });
  let whatsapp = { status: 'none', plan: '', expiresAt: null, active: false };
  if (wa.exists) {
    const d = wa.data();
    const exp = d.expiresAt ? new Date(d.expiresAt) : null;
    const active = d.status === 'active' && exp && !isNaN(exp) && exp.getTime() > Date.now();
    whatsapp = { status: active ? 'active' : 'expired', plan: d.plan || '', expiresAt: exp && !isNaN(exp) ? exp.toISOString() : null, active: !!active, adminGranted: !!d.adminGranted };
  }
  const w = wallet.exists ? wallet.data() : {};
  const purchased = Number(w.minutesPurchased || 0), used = Number(w.minutesUsed || 0);
  return {
    website: credit(web), app: credit(app), whatsapp,
    voice: { minutesPurchased: purchased, minutesUsed: used, remaining: Math.max(0, purchased - used), trialClaimed: w.trialClaimed === true },
    tiers: TIERS,
  };
}

async function audit(db, admin, uid, entry, by) {
  await userRef(db, uid).collection('admin_grants').add({ ...entry, by: by || 'admin', at: admin.firestore.FieldValue.serverTimestamp() });
}

/**
 * Website Studio / App Studio credits.
 *   { tier }            adds that tier's budget (same as buying it)
 *   { tokens }          adds / sets an exact amount
 *   { mode: 'add'|'set' } default add. 'set' makes the balance exactly `tokens`.
 */
async function grantCredits(db, admin, uid, service, body, by) {
  if (!TIERS[service]) throw new GrantError('Unknown service.');
  const mode = body.mode === 'set' ? 'set' : 'add';
  let amount;
  if (body.tier) {
    if (!(body.tier in TIERS[service])) throw new GrantError('Unknown tier.');
    if (mode === 'set') throw new GrantError('A tier can only be added. To set an exact balance, enter a number of credits.');
    amount = TIERS[service][body.tier];
  } else {
    amount = wholeNumber(body.tokens, 'Credits');
  }
  const ref = creditsRef(db, uid, service);
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const before = snap.exists ? Number(snap.data().tokensRemaining || 0) : 0;
    const after = mode === 'set' ? amount : before + amount;
    tx.set(ref, { tokensRemaining: after, purchased: true, lastAdminGrantAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    return { before, after };
  });
  await audit(db, admin, uid, { service, action: mode === 'set' ? 'set_credits' : (body.tier ? `add_tier_${body.tier}` : 'add_credits'), amount, ...result, note: String(body.note || '').slice(0, 200) }, by);
  return result;
}

/** WhatsApp Automation: activate / extend. Without an expiry, extends from today (or the current expiry if later). */
async function grantWhatsapp(db, admin, uid, body, by) {
  const plan = body.plan;
  if (!(plan in WA_PLANS)) throw new GrantError('Plan must be "monthly" or "annual".');
  const ref = waRef(db, uid);
  const now = new Date();
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const cur = snap.exists ? snap.data() : {};
    const curExp = cur.expiresAt ? new Date(cur.expiresAt) : null;
    let expiresAt;
    if (body.expiresAt) {
      expiresAt = new Date(body.expiresAt);
      if (isNaN(expiresAt.getTime())) throw new GrantError('Invalid expiry date.');
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(body.expiresAt))) expiresAt.setUTCHours(23, 59, 59, 0);   // valid through the whole chosen day
      if (expiresAt.getTime() <= now.getTime()) throw new GrantError('Expiry date must be in the future.');
    } else {
      const base = curExp && !isNaN(curExp) && curExp > now && cur.status === 'active' ? curExp : now;
      expiresAt = new Date(base); expiresAt.setMonth(expiresAt.getMonth() + WA_PLANS[plan]);
    }
    tx.set(ref, {
      plan, status: 'active',
      startedAt: cur.startedAt || now.toISOString(),
      expiresAt: expiresAt.toISOString(),
      orderId: cur.orderId && !cur.adminGranted ? cur.orderId : 'ADMIN-GRANT',
      adminGranted: true,
    }, { merge: true });
    return { plan, expiresAt: expiresAt.toISOString() };
  });
  await audit(db, admin, uid, { service: 'whatsapp', action: 'activate', ...result, note: String(body.note || '').slice(0, 200) }, by);
  return result;
}

async function revokeWhatsapp(db, admin, uid, by) {
  const ref = waRef(db, uid);
  const snap = await ref.get();
  if (!snap.exists) throw new GrantError('This company has no WhatsApp subscription.', 404);
  await ref.update({ status: 'expired', expiresAt: new Date().toISOString() });
  await audit(db, admin, uid, { service: 'whatsapp', action: 'revoke' }, by);
  return { ok: true };
}

/**
 * Astric Voice minutes. `minutes` > 0 adds, < 0 removes (never below what has already been used).
 * `trialClaimed` true/false lets the customer be offered (or denied) the one-time trial again.
 */
async function adjustVoice(db, admin, uid, body, by) {
  const ref = walletRef(db, uid);
  const hasMinutes = body.minutes !== undefined && body.minutes !== '' && body.minutes !== null;
  const delta = hasMinutes ? wholeNumber(body.minutes, 'Minutes', { allowNegative: true }) : 0;
  if (!hasMinutes && typeof body.trialClaimed !== 'boolean') throw new GrantError('Enter minutes to add or remove, or change the trial flag.');
  const result = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const w = snap.exists ? snap.data() : {};
    const purchased = Number(w.minutesPurchased || 0), used = Number(w.minutesUsed || 0);
    if (purchased + delta < used) {
      throw new GrantError(`Can't remove ${-delta} minutes: only ${Math.max(0, purchased - used)} are left (the rest were already used).`);
    }
    const update = { lastAdminGrantAt: admin.firestore.FieldValue.serverTimestamp() };
    if (hasMinutes) update.minutesPurchased = purchased + delta;
    if (typeof body.trialClaimed === 'boolean') update.trialClaimed = body.trialClaimed;
    tx.set(ref, update, { merge: true });
    return { before: Math.max(0, purchased - used), after: Math.max(0, purchased + delta - used) };
  });
  await audit(db, admin, uid, { service: 'voice', action: hasMinutes ? (delta >= 0 ? 'add_minutes' : 'remove_minutes') : 'trial_flag', amount: delta, ...(typeof body.trialClaimed === 'boolean' ? { trialClaimed: body.trialClaimed } : {}), ...result, note: String(body.note || '').slice(0, 200) }, by);
  return result;
}

module.exports = { TIERS, WA_PLANS, GrantError, readServices, grantCredits, grantWhatsapp, revokeWhatsapp, adjustVoice };
