// server/services/recycleBin.js
//
// A safety net for the admin panel's Delete button. Firebase has no "undelete" for login accounts, so before
// an account is deleted a restorable copy is saved to admin_deleted_users/{uid}:
//   • the login (uid, email, name, phone, providers, disabled flag)
//   • the user's profile document users/{uid}
//   • for an employee: their record in the company's employees list
// Restoring re-creates the login with the SAME uid (so everything keyed by uid lines up again), puts the profile
// back, and hands back a password-reset link (passwords can't be copied, so the person sets a new one — people who
// sign in with Google just sign in again).
//
// NOT covered: a company's leads / customers / projects / chats. Deleting a company still removes those for good;
// the Delete button says so and needs typing DELETE. Turn on Firestore point-in-time recovery for that.
'use strict';

const BIN = 'admin_deleted_users';

class BinError extends Error { constructor(msg, status = 400) { super(msg); this.status = status; } }

async function snapshotUser(db, admin, uid, by, { withOwner = '' } = {}) {
  let auth = null;
  try { auth = await admin.auth().getUser(uid); } catch (e) { if (e.code !== 'auth/user-not-found') throw e; }
  const profSnap = await db.collection('users').doc(uid).get();
  const profile = profSnap.exists ? profSnap.data() : null;
  if (!auth && !profile) return null;                                   // nothing to save

  let employeeRecord = null;
  if (profile && profile.role === 'employee' && profile.adminId) {
    const r = await db.collection('users').doc(profile.adminId).collection('employees').doc(uid).get();
    if (r.exists) employeeRecord = r.data();
  }
  const entry = {
    uid,
    email: (auth && auth.email) || (profile && profile.email) || '',
    displayName: (auth && auth.displayName) || (profile && profile.name) || '',
    phoneNumber: (auth && auth.phoneNumber) || '',
    photoURL: (auth && auth.photoURL) || '',
    disabled: !!(auth && auth.disabled),
    emailVerified: !!(auth && auth.emailVerified),
    providers: auth ? (auth.providerData || []).map((p) => p.providerId) : [],
    createdAt: (auth && auth.metadata && auth.metadata.creationTime) || '',
    hadLogin: !!auth,
    profile,                                   // null = it was a leftover login with no profile
    employeeRecord,
    role: (profile && profile.role) || 'user',
    adminId: (profile && profile.adminId) || '',
    orgName: (profile && (profile.organizationName || profile.companyName)) || '',
    deletedWithOwner: withOwner,
    deletedBy: by || 'admin',
    deletedAt: admin.firestore.FieldValue.serverTimestamp(),
    restoredAt: null,
  };
  await db.collection(BIN).doc(uid).set(entry);
  return entry;
}

/** What the panel shows (no profile contents). Newest first. */
async function listBin(db) {
  // Newest first and capped — the bin only ever shows the latest entries, so there is no need to read all of it.
  const snap = await db.collection(BIN).orderBy('deletedAt', 'desc').limit(300).get();
  const toMs = (t) => (t && typeof t.toDate === 'function' ? t.toDate().getTime() : 0);
  return snap.docs.map((d) => {
    const x = d.data();
    return {
      uid: d.id, email: x.email, displayName: x.displayName, role: x.role, orgName: x.orgName, providers: x.providers || [],
      hadProfile: !!x.profile, hadLogin: !!x.hadLogin, deletedBy: x.deletedBy, deletedWithOwner: x.deletedWithOwner || '',
      deletedAt: toMs(x.deletedAt) ? new Date(toMs(x.deletedAt)).toISOString() : null,
      restoredAt: toMs(x.restoredAt) ? new Date(toMs(x.restoredAt)).toISOString() : null,
    };
  }).filter((e) => !e.restoredAt).sort((a, b) => String(b.deletedAt).localeCompare(String(a.deletedAt))).slice(0, 500);
}

async function restoreUser(db, admin, uid, by) {
  const ref = db.collection(BIN).doc(uid);
  const snap = await ref.get();
  if (!snap.exists) throw new BinError('That account is not in the deleted list.', 404);
  const x = snap.data();
  if (x.restoredAt) throw new BinError('That account was already restored.');

  if (x.hadLogin) {
    if (!x.email) throw new BinError('This deleted account has no email saved, so its login cannot be re-created.');
    try {
      await admin.auth().createUser({
        uid, email: x.email, emailVerified: !!x.emailVerified, disabled: !!x.disabled,
        ...(x.displayName ? { displayName: x.displayName } : {}),
        ...(x.phoneNumber ? { phoneNumber: x.phoneNumber } : {}),
        ...(x.photoURL ? { photoURL: x.photoURL } : {}),
      });
    } catch (e) {
      if (e.code === 'auth/uid-already-exists') throw new BinError('A login with this id already exists.');
      if (e.code === 'auth/email-already-exists') throw new BinError(`The email ${x.email} is now used by another account, so this one cannot be restored as-is.`);
      throw e;
    }
  }
  // Profile back (never overwrite a profile that exists again in the meantime)
  const profRef = db.collection('users').doc(uid);
  if (x.profile && !(await profRef.get()).exists) await profRef.set(x.profile);
  // Employee: back in their company's list, if that company still exists
  if (x.employeeRecord && x.adminId) {
    const owner = await db.collection('users').doc(x.adminId).get();
    if (owner.exists) await db.collection('users').doc(x.adminId).collection('employees').doc(uid).set(x.employeeRecord, { merge: true });
  }
  let resetLink = '';
  if (x.hadLogin && x.email) {
    try { resetLink = await admin.auth().generatePasswordResetLink(x.email); } catch (_) { /* optional */ }
  }
  await ref.update({ restoredAt: admin.firestore.FieldValue.serverTimestamp(), restoredBy: by || 'admin' });
  return { uid, email: x.email, resetLink, profileRestored: !!x.profile, loginRestored: !!x.hadLogin };
}

async function purgeBinEntry(db, uid) {
  const ref = db.collection(BIN).doc(uid);
  if (!(await ref.get()).exists) throw new BinError('Not found.', 404);
  await ref.delete();
}

module.exports = { BIN, BinError, snapshotUser, listBin, restoreUser, purgeBinEntry };
