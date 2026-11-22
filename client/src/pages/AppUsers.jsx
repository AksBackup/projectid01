// import { useState, useEffect, useCallback } from 'react';
// import { useAuth } from '../hooks/useAuth.jsx';
// import './AppUsers.css';

// function fmtTokens(n) {
//   if (n >= 100000) return `${(n/100000).toFixed(1)}L`;
//   if (n >= 1000)   return `${(n/1000).toFixed(n%1000===0?0:1)}k`;
//   return String(n);
// }

// function timeAgo(date) {
//   if (!date) return '—';
//   const s = Math.floor((Date.now() - new Date(date)) / 1000);
//   if (s < 3600)   return `${Math.floor(s/60)}m ago`;
//   if (s < 86400)  return `${Math.floor(s/3600)}h ago`;
//   if (s < 604800) return `${Math.floor(s/86400)}d ago`;
//   return new Date(date).toLocaleDateString('en-IN');
// }

// const PLAN_RANK = { premium: 0, standard: 1, basic: 2 };

// export default function AppUsers() {
//   const { apiFetch }   = useAuth();
//   const [users,   setUsers]   = useState([]);
//   const [total,   setTotal]   = useState(0);
//   const [loading, setLoading] = useState(true);
//   const [search,  setSearch]  = useState('');
//   const [planFilter, setPlanFilter] = useState('all');
//   const [sortBy,  setSortBy]  = useState('plan'); // plan | tokens | created

//   const load = useCallback(async () => {
//     setLoading(true);
//     try {
//       const res = await apiFetch('/api/users');
//       const d   = await res.json();
//       setUsers(d.users  || []);
//       setTotal(d.total || 0);
//     } catch (e) { console.error(e); }
//     finally { setLoading(false); }
//   }, [apiFetch]);

//   useEffect(() => { load(); }, [load]);

//   // Filter + sort client-side
//   const visible = users
//     .filter(u => {
//       if (planFilter !== 'all' && u.plan !== planFilter) return false;
//       if (search) {
//         const q = search.toLowerCase();
//         return (u.email||'').includes(q) || (u.displayName||'').toLowerCase().includes(q) || (u.orgName||'').toLowerCase().includes(q);
//       }
//       return true;
//     })
//     .sort((a, b) => {
//       if (sortBy === 'plan')    return (PLAN_RANK[a.plan]??3) - (PLAN_RANK[b.plan]??3);
//       if (sortBy === 'tokens')  return b.tokensUsed - a.tokensUsed;
//       if (sortBy === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
//       return 0;
//     });

//   const progressColor = pct =>
//     pct >= 90 ? 'var(--danger)' : pct >= 60 ? 'var(--warning)' : 'var(--success)';

//   return (
//     <div className="users-page">
//       <div className="page-header">
//         <div>
//           <h1 className="page-title">App Users</h1>
//           <p className="page-sub">{total} registered users on Firebase</p>
//         </div>
//         <button className="btn btn-ghost btn-sm" onClick={load}>↻ Refresh</button>
//       </div>

//       {/* Filters bar */}
//       <div className="users-toolbar">
//         <input
//           className="input search-input"
//           placeholder="Search by email, name, org…"
//           value={search}
//           onChange={e => setSearch(e.target.value)}
//           style={{ maxWidth: 280 }}
//         />
//         <div className="plan-filters">
//           {['all', 'premium', 'standard', 'basic'].map(p => (
//             <button
//               key={p}
//               className={`filter-tab${planFilter === p ? ' active' : ''}`}
//               onClick={() => setPlanFilter(p)}
//             >
//               {p.charAt(0).toUpperCase() + p.slice(1)}
//             </button>
//           ))}
//         </div>
//         <select
//           className="input sort-select"
//           value={sortBy}
//           onChange={e => setSortBy(e.target.value)}
//           style={{ width: 'auto', padding: '7px 12px' }}
//         >
//           <option value="plan">Sort: Plan</option>
//           <option value="tokens">Sort: Token Usage</option>
//           <option value="created">Sort: Newest</option>
//         </select>
//       </div>

//       {loading ? (
//         <div className="page-loading"><span className="spinner" /> Loading Firebase users…</div>
//       ) : visible.length === 0 ? (
//         <div className="empty-state">
//           <span>⬡</span>
//           <p>No users found.</p>
//         </div>
//       ) : (
//         <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
//           <div className="table-wrap">
//             <table>
//               <thead>
//                 <tr>
//                   <th>User</th>
//                   <th>Plan</th>
//                   <th>Cycle</th>
//                   <th>Tokens Used</th>
//                   <th>Usage</th>
//                   <th>Add-on Left</th>
//                   <th>Last Reset</th>
//                   <th>Last Sign-in</th>
//                 </tr>
//               </thead>
//               <tbody>
//                 {visible.map(u => (
//                   <tr key={u.uid}>
//                     <td>
//                       <div className="user-row">
//                         {u.photoURL
//                           ? <img src={u.photoURL} alt="" className="user-thumb" referrerPolicy="no-referrer" />
//                           : <div className="user-thumb-placeholder">{(u.displayName||u.email||'?')[0].toUpperCase()}</div>}
//                         <div>
//                           <div className="user-dname">{u.displayName || '—'}</div>
//                           <div className="user-uemail">{u.email}</div>
//                           {u.orgName && <div className="user-org">{u.orgName}</div>}
//                         </div>
//                       </div>
//                     </td>
//                     <td><span className={`badge badge-${u.plan}`}>{u.plan}</span></td>
//                     <td style={{ fontSize:'0.8rem', color:'var(--text-2)' }}>{u.cycle}</td>
//                     <td>
//                       <div className="token-cell">
//                         <span className="token-used">{fmtTokens(u.tokensUsed)}</span>
//                         <span className="token-sep">/</span>
//                         <span className="token-alloc">{fmtTokens(u.allocation)}</span>
//                       </div>
//                     </td>
//                     <td>
//                       <div style={{ display:'flex', alignItems:'center', gap:8 }}>
//                         <div className="progress-bar" style={{ width:80 }}>
//                           <div
//                             className="progress-fill"
//                             style={{ width:`${u.usagePct}%`, background: progressColor(u.usagePct) }}
//                           />
//                         </div>
//                         <span style={{ fontSize:'0.75rem', color:'var(--text-2)', width:32 }}>{u.usagePct}%</span>
//                       </div>
//                     </td>
//                     <td>
//                       <span style={{ color: u.addonLeft > 0 ? 'var(--gold)' : 'var(--text-3)', fontSize:'0.85rem', fontWeight: u.addonLeft > 0 ? 600 : 400 }}>
//                         {u.addonLeft > 0 ? `+${fmtTokens(u.addonLeft)}` : '—'}
//                       </span>
//                     </td>
//                     <td style={{ fontSize:'0.8rem', color:'var(--text-3)' }}>{u.lastReset || '—'}</td>
//                     <td style={{ fontSize:'0.8rem', color:'var(--text-3)', whiteSpace:'nowrap' }}>{timeAgo(u.lastSignIn)}</td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//           <div className="table-footer">
//             Showing {visible.length} of {total} users
//             {search || planFilter !== 'all' ? ` (filtered)` : ''}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import './AppUsers.css';

function fmtTokens(n) {
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return String(n || 0);
}

function timeAgo(date) {
  if (!date) return '—';
  const s = Math.floor((Date.now() - new Date(date)) / 1000);
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(date).toLocaleDateString('en-IN');
}

const PLAN_RANK = { premium: 0, standard: 1, basic: 2 };

export default function AppUsers() {
  const { apiFetch } = useAuth();
  const [users, setUsers] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [sortBy, setSortBy] = useState('plan');

  const [selectedUser, setSelectedUser] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const [roleFilter, setRoleFilter] = useState('all');        // all | owners | employees | noprofile
  const [planUser, setPlanUser] = useState(null);              // user whose plan is being edited
  const [showDeleted, setShowDeleted] = useState(false);       // "Recently deleted" safety-net screen

  // The server keeps the user list for a few minutes (it costs about two database reads per login to build);
  // `fresh` — the Refresh button — makes it read everything again.
  const load = useCallback(async (fresh = false) => {
    setLoading(true);
    try {
      const res = await apiFetch(fresh === true ? '/api/users?fresh=1' : '/api/users');
      const d = await res.json();
      setUsers(d.users || []);
      setTotal(d.total || 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [apiFetch]);

  useEffect(() => { load(); }, [load]);

  const openDetails = async (uid) => {
    setDetailsLoading(true);
    setSelectedUser(null);
    try {
      const res = await apiFetch(`/api/users/${uid}`);
      const d = await res.json();
      setSelectedUser(d.user || null);
    } catch (e) {
      console.error(e);
    } finally {
      setDetailsLoading(false);
    }
  };

  const toggleRestrict = async (u) => {
    const restricted = !(u.disabled || u.restricted);
    const reason = restricted ? 'Restricted by admin from AppUsers panel' : '';
    setActionLoading(u.uid);
    try {
      await apiFetch(`/api/users/${u.uid}/restrict`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restricted, reason }),
      });
      await load();
      if (selectedUser?.uid === u.uid) {
        await openDetails(u.uid);
      }
    } catch (e) {
      console.error(e);
      alert('Failed to update user status.');
    } finally {
      setActionLoading(null);
    }
  };

  const deleteUser = async (u) => {
    const extra = u.isEmployee
      ? '\n\nThey will also be removed from their company\'s chats, leads, customers, tasks and file shares.'
      : (u.role === 'employee' || u.orphan ? '' : '\n\nThis also deletes ALL of this company\'s employees (logins and data).');
    const typed = window.prompt(
      `Delete ${u.email || u.name || u.uid}?${extra}\n\n` +
      `A copy of their login and profile is saved under "Recently deleted" so you can restore them. ` +
      `A company's leads, customers and projects are NOT saved and cannot be brought back.\n\nType DELETE to confirm.`);
    if (typed === null) return;
    if (typed.trim() !== 'DELETE') { alert('Nothing was deleted — you must type DELETE exactly.'); return; }

    setActionLoading(u.uid);
    try {
      const res = await apiFetch(`/api/users/${u.uid}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        alert(`Not deleted: ${d.error || 'the server refused the request.'}`);
        return;
      }
      setSelectedUser(null);
      await load();
    } catch (e) {
      console.error(e);
      alert('Failed to delete user.');
    } finally {
      setActionLoading(null);
    }
  };

  const visible = users
    .filter(u => {
      if (planFilter !== 'all' && u.plan !== planFilter) return false;
      if (roleFilter === 'owners' && u.isEmployee) return false;
      if (roleFilter === 'employees' && !u.isEmployee) return false;
      if (roleFilter === 'noprofile' && !u.orphan) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          (u.email || '').toLowerCase().includes(q) ||
          (u.name || u.displayName || '').toLowerCase().includes(q) ||
          (u.orgName || '').toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'plan') return (PLAN_RANK[a.plan] ?? 3) - (PLAN_RANK[b.plan] ?? 3);
      if (sortBy === 'tokens') return (b.tokensUsed || 0) - (a.tokensUsed || 0);
      if (sortBy === 'created') return new Date(b.createdAt) - new Date(a.createdAt);
      return 0;
    });

  const progressColor = pct =>
    pct >= 90 ? 'var(--danger)' : pct >= 60 ? 'var(--warning)' : 'var(--success)';

  const isRestricted = u => !!(u?.disabled || u?.restricted);

  return (
    <div className="users-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">App Users</h1>
          <p className="page-sub">{total} registered users on Firebase</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => load(true)}>↻ Refresh</button>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowDeleted(true)}>🗑 Recently deleted</button>
      </div>

      <div className="users-toolbar">
        <input
          className="input search-input"
          placeholder="Search by email, name, org…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ maxWidth: 280 }}
        />
        <div className="plan-filters">
          {['all', 'premium', 'standard', 'basic'].map(p => (
            <button
              key={p}
              className={`filter-tab${planFilter === p ? ' active' : ''}`}
              onClick={() => setPlanFilter(p)}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
        <div className="plan-filters">
          {[['all', 'Everyone'], ['owners', 'Companies'], ['employees', 'Employees'], ['noprofile', `No profile (${users.filter(x => x.orphan).length})`]].map(([k, label]) => (
            <button key={k} className={`filter-tab${roleFilter === k ? ' active' : ''}`} onClick={() => setRoleFilter(k)}>
              {label}
            </button>
          ))}
        </div>
        <select
          className="input sort-select"
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          style={{ width: 'auto', padding: '7px 12px' }}
        >
          <option value="plan">Sort: Plan</option>
          <option value="tokens">Sort: Token Usage</option>
          <option value="created">Sort: Newest</option>
        </select>
      </div>

      {loading ? (
        <div className="page-loading"><span className="spinner" /> Loading Firebase users…</div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <span>⬡</span>
          <p>No users found.</p>
        </div>
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Plan</th>
                  <th>Cycle</th>
                  <th>Tokens Used</th>
                  <th>Usage</th>
                  <th>Add-on Left</th>
                  <th>Last Reset</th>
                  <th>Last Sign-in</th>
                  <th className="sticky-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(u => (
                  <tr key={u.uid}>
                    <td>
                      <div className="user-row">
                        {u.photoURL
                          ? <img src={u.photoURL} alt="" className="user-thumb" referrerPolicy="no-referrer" />
                          : <div className="user-thumb-placeholder">{(u.name || u.displayName || u.email || '?')[0].toUpperCase()}</div>}
                        <div>
                          <div className="user-dname">{u.name || u.displayName || '—'}</div>
                          <div className="user-uemail">{u.email}</div>
                          {u.orgName && <div className="user-org">{u.orgName}</div>}
                          {u.isEmployee && <div className="user-org" style={{ color: 'var(--gold)' }}>Employee · uses company plan</div>}
                          {u.orphan && <div className="user-org" style={{ color: 'var(--warning)' }} title="This login has no app profile. Assigning a plan or service creates one.">No app profile yet</div>}
                          {isRestricted(u) && <div className="user-org" style={{ color: 'var(--danger)' }}>Restricted</div>}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${u.plan}`}>{u.plan}</span>
                      {!u.isEmployee && <button className="btn btn-ghost btn-sm" title="Change plan / expiry" onClick={() => setPlanUser(u)} style={{ marginLeft: 6, padding: '1px 6px' }}>✎</button>}
                      {u.specialPlan && <div className="user-org" style={{ color: 'var(--gold)' }}>★ {u.specialPlan}</div>}
                      {u.planSource === 'admin' && <div className="user-org">set by admin</div>}
                      {u.plan !== 'basic' && !u.planExpired && <div className="user-org">{u.planExpiresAt ? `until ${new Date(u.planExpiresAt).toLocaleDateString()}` : 'no expiry'}</div>}
                      {u.planExpired && <div className="user-org" style={{ color: 'var(--danger)' }}>plan expired</div>}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{u.cycle}</td>
                    <td>
                      <div className="token-cell">
                        <span className="token-used">{fmtTokens(u.tokensUsed)}</span>
                        <span className="token-sep">/</span>
                        <span className="token-alloc">{fmtTokens(u.allocation)}</span>
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="progress-bar" style={{ width: 80 }}>
                          <div
                            className="progress-fill"
                            style={{ width: `${u.usagePct}%`, background: progressColor(u.usagePct) }}
                          />
                        </div>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-2)', width: 32 }}>{u.usagePct}%</span>
                      </div>
                      {u.imageLimit > 0 && <div className="user-org" style={{ marginTop: 4 }}>🖼 {u.imagesUsed || 0} / {u.imageLimit} images</div>}
                    </td>
                    <td>
                      <span style={{ color: u.addonLeft > 0 ? 'var(--gold)' : 'var(--text-3)', fontSize: '0.85rem', fontWeight: u.addonLeft > 0 ? 600 : 400 }}>
                        {u.addonLeft > 0 ? `+${fmtTokens(u.addonLeft)}` : '—'}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>{u.lastReset || '—'}</td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-3)', whiteSpace: 'nowrap' }}>{timeAgo(u.lastSignIn)}</td>
                    <td className="sticky-actions">
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', minWidth: 260 }}>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => openDetails(u.uid)}
                        >
                          View
                        </button>
                        {!u.isEmployee && (
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setPlanUser(u)}
                            style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
                          >
                            Plan &amp; services
                          </button>
                        )}
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => toggleRestrict(u)}
                          disabled={actionLoading === u.uid}
                          style={isRestricted(u) ? { borderColor: 'var(--warning)' } : {}}
                        >
                          {isRestricted(u) ? 'Unrestrict' : 'Restrict'}
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => deleteUser(u)}
                          disabled={actionLoading === u.uid}
                          style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            Showing {visible.length} of {total} users
            {search || planFilter !== 'all' ? ' (filtered)' : ''}
          </div>
        </div>
      )}

      {selectedUser || detailsLoading ? (
        <div
          onClick={() => setSelectedUser(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 16,
            zIndex: 9999,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: 'min(980px, 96vw)',
              maxHeight: '90vh',
              overflow: 'auto',
              background: 'var(--bg)',
              borderRadius: 20,
              boxShadow: '0 24px 80px rgba(0,0,0,0.35)',
              padding: 20,
            }}
          >
            {detailsLoading ? (
              <div className="page-loading"><span className="spinner" /> Loading user details…</div>
            ) : selectedUser ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'flex-start' }}>
                  <div>
                    <h2 style={{ margin: 0 }}>{selectedUser.name || selectedUser.displayName || selectedUser.email}</h2>
                    <p style={{ margin: '6px 0 0', color: 'var(--text-2)' }}>{selectedUser.email}</p>
                    {selectedUser.organizationName && (
                      <p style={{ margin: '6px 0 0', color: 'var(--text-2)' }}>{selectedUser.organizationName}</p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <span className={`badge badge-${selectedUser.plan}`}>{selectedUser.plan}</span>
                    <span className="badge" style={{ background: isRestricted(selectedUser) ? 'rgba(220,38,38,0.15)' : 'rgba(34,197,94,0.15)' }}>
                      {isRestricted(selectedUser) ? 'restricted' : 'active'}
                    </span>
                    <button className="btn btn-ghost btn-sm" onClick={() => setSelectedUser(null)}>Close</button>
                  </div>
                </div>

                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                  marginTop: 18,
                }}>
                  <InfoBox title="Auth" rows={[
                    ['UID', selectedUser.uid],
                    ['Created', selectedUser.createdAt ? new Date(selectedUser.createdAt).toLocaleString() : '—'],
                    ['Last sign-in', selectedUser.lastSignIn ? new Date(selectedUser.lastSignIn).toLocaleString() : '—'],
                    ['Disabled', String(!!selectedUser.disabled)],
                  ]} />

                  <InfoBox title="Subscription" rows={[
                    ['Plan', selectedUser.plan || 'basic'],
                    ['Special plan', selectedUser.specialPlan || '—'],
                    ['Cycle', selectedUser.cycle || 'monthly'],
                    ['Set by', selectedUser.planSource === 'admin' ? 'Admin panel' : (selectedUser.planSource || '—')],
                    ['Active', String(!selectedUser.planExpired)],
                    ['Expires at', selectedUser.planExpiresAt ? new Date(selectedUser.planExpiresAt).toLocaleString() : 'never'],
                    ['Custom AI tokens', selectedUser.customLimits?.aiTokens ?? 'plan default'],
                    ['Custom images', selectedUser.customLimits?.images ?? 'plan default'],
                    ['Images used', `${selectedUser.imagesUsed || 0} / ${selectedUser.imageLimit || 0}`],
                  ]} />

                  <InfoBox title="Usage" rows={[
                    ['Allocation', fmtTokens(selectedUser.allocation)],
                    ['Tokens used', fmtTokens(selectedUser.tokensUsed)],
                    ['Tokens left', fmtTokens(selectedUser.tokensLeft)],
                    ['Add-on left', fmtTokens(selectedUser.addonLeft)],
                    ['Usage %', `${selectedUser.usagePct}%`],
                    ['Last reset', selectedUser.lastReset || '—'],
                  ]} />

                  <InfoBox title="Firestore Profile" rows={[
                    ['Name', selectedUser.firestore?.name || selectedUser.name || '—'],
                    ['Organization', selectedUser.firestore?.organizationName || selectedUser.organizationName || '—'],
                    ['Role', selectedUser.firestore?.role || selectedUser.role || 'user'],
                    ['Restricted', String(!!selectedUser.firestore?.restricted)],
                    ['Restriction reason', selectedUser.firestore?.restrictionReason || selectedUser.restrictionReason || '—'],
                  ]} />
                </div>

                <div style={{ marginTop: 18 }}>
                  <h3 style={{ marginBottom: 10 }}>Raw Firestore Document</h3>
                  <pre style={{
                    margin: 0,
                    padding: 16,
                    background: 'rgba(127,127,127,0.12)',
                    borderRadius: 14,
                    overflow: 'auto',
                    fontSize: 12,
                    lineHeight: 1.5,
                  }}>
{JSON.stringify(selectedUser.firestore || {}, null, 2)}
                  </pre>
                </div>

                <div style={{ display: 'flex', gap: 10, marginTop: 18, flexWrap: 'wrap' }}>
                  {!selectedUser.isEmployee && (
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => setPlanUser(selectedUser)}
                      style={{ borderColor: 'var(--gold)', color: 'var(--gold)' }}
                    >
                      Plan &amp; services
                    </button>
                  )}
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => toggleRestrict(selectedUser)}
                    disabled={actionLoading === selectedUser.uid}
                  >
                    {isRestricted(selectedUser) ? 'Unrestrict' : 'Restrict'}
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => deleteUser(selectedUser)}
                    disabled={actionLoading === selectedUser.uid}
                    style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
                  >
                    Delete User
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : null}

      {showDeleted && <DeletedUsersModal apiFetch={apiFetch} onClose={() => setShowDeleted(false)} onRestored={load} />}

      {planUser && (
        <PlanModal
          user={planUser}
          apiFetch={apiFetch}
          onClose={() => setPlanUser(null)}
          onSaved={async () => {
            const uid = planUser.uid;
            setPlanUser(null);
            await load();
            if (selectedUser?.uid === uid) await openDetails(uid);
          }}
        />
      )}
    </div>
  );
}

// Manually set a company's plan: tier, optional special-plan name, expiry, and its own AI token / image
// limits. Saved to users/{uid}.subscription — the app and the payment server pick it up immediately.
function PlanModal({ user, apiFetch, onClose, onSaved }) {
  const [plan, setPlan] = useState(user.plan || 'basic');
  const [cycle, setCycle] = useState(user.cycle || 'monthly');
  const [special, setSpecial] = useState(user.specialPlan || '');
  const [expiry, setExpiry] = useState(user.planExpiresAt ? user.planExpiresAt.slice(0, 10) : '');
  const [aiTokens, setAiTokens] = useState(user.customLimits?.aiTokens ?? '');
  const [images, setImages] = useState(user.customLimits?.images ?? '');
  const [note, setNote] = useState(user.planNote || '');
  const [resetUsage, setResetUsage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('plan');   // plan | services

  const call = async (method, body) => {
    setSaving(true); setError('');
    try {
      const res = await apiFetch(`/api/users/${user.uid}/plan`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Could not save.'); return; }
      await onSaved();
    } catch (e) {
      setError(e.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const save = () => call('PUT', {
    plan, cycle,
    specialPlanName: special.trim(),
    expiresAt: expiry || null,
    aiTokenLimit: aiTokens === '' ? null : Number(aiTokens),
    imageLimit: images === '' ? null : Number(images),
    note: note.trim(),
    resetUsage,
  });

  const label = { display: 'block', fontSize: '0.78rem', color: 'var(--text-2)', marginBottom: 4, marginTop: 12 };
  const hint = { fontSize: '0.72rem', color: 'var(--text-3)', marginTop: 3 };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520, maxHeight: '92vh', overflow: 'auto' }}>
        <div className="modal-header">
          <div>
            <div className="modal-title">Plan &amp; services</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{user.orgName || user.name || user.email}</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {user.orphan && (
          <div className="pricing-status" style={{ marginBottom: 10, fontSize: '0.78rem' }}>
            This login has no app profile yet. Saving a plan or service creates one (name, email, company "My Company") so the account works in the app.
          </div>
        )}
        <div className="plan-filters" style={{ marginBottom: 6 }}>
          <button className={`filter-tab${tab === 'plan' ? ' active' : ''}`} onClick={() => setTab('plan')}>Plan</button>
          <button className={`filter-tab${tab === 'services' ? ' active' : ''}`} onClick={() => setTab('services')}>Services</button>
        </div>

        {tab === 'services' ? <ServicesPanel user={user} apiFetch={apiFetch} /> : (<>
        <label style={label}>Plan (which features it unlocks)</label>
        <div className="plan-filters">
          {['basic', 'standard', 'premium'].map(p => (
            <button key={p} className={`filter-tab${plan === p ? ' active' : ''}`} onClick={() => setPlan(p)}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>

        <label style={label}>Billing cycle</label>
        <select className="input" value={cycle} onChange={e => setCycle(e.target.value)}>
          <option value="monthly">Monthly</option>
          <option value="quarterly">Quarterly</option>
          <option value="annual">Annual</option>
        </select>

        <label style={label}>Special plan name (optional)</label>
        <input className="input" value={special} maxLength={60} placeholder="e.g. Enterprise Gold" onChange={e => setSpecial(e.target.value)} />
        <div style={hint}>A label for a custom deal. It behaves as the plan chosen above, plus the custom limits below.</div>

        <label style={label}>Plan expires on</label>
        <input className="input" type="date" value={expiry} onChange={e => setExpiry(e.target.value)} />
        <div style={hint}>Leave empty for no expiry. When it passes, the company drops back to Basic and the custom limits stop applying.</div>

        <label style={label}>AI tokens per month (this company only)</label>
        <input className="input" type="number" min="0" step="1" value={aiTokens} placeholder="plan default" onChange={e => setAiTokens(e.target.value)} />

        <label style={label}>Image Studio — max images per month (this company only)</label>
        <input className="input" type="number" min="0" step="1" value={images} placeholder="plan default" onChange={e => setImages(e.target.value)} />
        <div style={hint}>The organisation's image threshold, shared by its admin and employees. 0 = Image Studio can't generate.</div>

        <label style={label}>Internal note (not shown to the company)</label>
        <input className="input" value={note} maxLength={300} onChange={e => setNote(e.target.value)} />

        <label style={{ ...label, display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
          <input type="checkbox" checked={resetUsage} onChange={e => setResetUsage(e.target.checked)} />
          Also reset this month's token and image usage to 0
        </label>

        {error && <div className="pricing-status error" style={{ marginTop: 12 }}>✗ {error}</div>}

        <div style={{ display: 'flex', gap: 8, marginTop: 18, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button
            className="btn btn-ghost btn-sm"
            disabled={saving}
            style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            onClick={() => window.confirm('Put this company back on the free Basic plan and clear its custom limits?') && call('DELETE')}
          >
            Reset to Basic
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-ghost btn-sm" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn btn-primary btn-sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save plan'}</button>
          </div>
        </div>
        </>)}
      </div>
    </div>
  );
}

// ── Recently deleted: restore an account that was deleted by mistake ────────────────────────────────
// Restores the login (same id) and profile. Passwords can't be copied, so a reset link is shown to send them.
function DeletedUsersModal({ apiFetch, onClose, onRestored }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState(null);   // { email, resetLink }

  const load = useCallback(async () => {
    try {
      const res = await apiFetch('/api/deleted-users');
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Could not load.'); return; }
      setRows(d.users || []);
    } catch (e) { setError(e.message || 'Network error.'); }
  }, [apiFetch]);
  useEffect(() => { load(); }, [load]);

  const restore = async (u) => {
    setBusy(u.uid); setError(''); setResult(null);
    try {
      const res = await apiFetch(`/api/deleted-users/${u.uid}/restore`, { method: 'POST' });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setError(d.error || 'Could not restore.'); return; }
      setResult({ email: d.email, resetLink: d.resetLink });
      await load();
      if (onRestored) await onRestored();
    } catch (e) { setError(e.message || 'Network error.'); }
    finally { setBusy(''); }
  };

  const forget = async (u) => {
    if (!window.confirm(`Remove the saved copy of ${u.email || u.uid} for good? After this they can no longer be restored.`)) return;
    setBusy(u.uid);
    try { await apiFetch(`/api/deleted-users/${u.uid}`, { method: 'DELETE' }); await load(); }
    finally { setBusy(''); }
  };

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 680, maxHeight: '92vh', overflow: 'auto' }}>
        <div className="modal-header">
          <div>
            <div className="modal-title">Recently deleted</div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>Accounts removed from this panel. Restore brings back the login and profile.</div>
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {error && <div className="pricing-status error">✗ {error}</div>}
        {result && (
          <div className="pricing-status success" style={{ wordBreak: 'break-all' }}>
            ✓ Restored {result.email}. Passwords can't be copied — send them this link to set a new one (people who use Google just sign in):
            {result.resetLink
              ? <div style={{ marginTop: 6 }}><input className="input" readOnly value={result.resetLink} onFocus={e => e.target.select()} /> <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => navigator.clipboard && navigator.clipboard.writeText(result.resetLink)}>Copy link</button></div>
              : <div style={{ marginTop: 6 }}>(A reset link could not be generated — use "Forgot password" on the sign-in page.)</div>}
          </div>
        )}

        {!rows ? <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-2)' }}>Loading…</div>
          : rows.length === 0 ? <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-2)' }}>Nothing here. Accounts deleted from now on will appear here.</div>
          : (
            <div className="table-wrap" style={{ marginTop: 12 }}>
              <table>
                <thead><tr><th>Account</th><th>Type</th><th>Deleted</th><th></th></tr></thead>
                <tbody>
                  {rows.map(u => (
                    <tr key={u.uid}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.email || u.displayName || u.uid}</div>
                        {u.orgName && <div className="user-org">{u.orgName}</div>}
                        {u.deletedWithOwner && <div className="user-org">deleted with their company</div>}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-2)' }}>{u.role === 'employee' ? 'Employee' : (u.hadProfile ? 'Company / user' : 'Leftover login')}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-2)', whiteSpace: 'nowrap' }}>{u.deletedAt ? new Date(u.deletedAt).toLocaleString() : '—'}<div className="user-org">by {u.deletedBy}</div></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => restore(u)}>{busy === u.uid ? '…' : 'Restore'}</button>
                          <button className="btn btn-ghost btn-sm" disabled={!!busy} style={{ color: 'var(--danger)' }} onClick={() => forget(u)}>Remove</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </div>
  );
}

// ── Services: manually assign what a company would otherwise buy ───────────────────────────────────
// Website Studio / App Studio credits, WhatsApp Automation subscription, Astric Voice minutes. Writes the
// same documents the payment server writes on a purchase, and every change is logged server-side.
const fmtNum = n => Number(n || 0).toLocaleString();
const cardStyle = { border: '1px solid var(--border)', borderRadius: 12, padding: 14, marginTop: 12 };
const cardTitle = { fontWeight: 700, fontSize: '0.9rem', marginBottom: 2 };
const subStyle = { fontSize: '0.75rem', color: 'var(--text-2)', marginBottom: 10 };
const rowStyle = { display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 };

function ServicesPanel({ user, apiFetch }) {
  const [svc, setSvc] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState(null);          // { type: 'ok' | 'err', text }
  const [webTokens, setWebTokens] = useState('');
  const [webMode, setWebMode] = useState('add');
  const [appTokens, setAppTokens] = useState('');
  const [appMode, setAppMode] = useState('add');
  const [waPlan, setWaPlan] = useState('monthly');
  const [waDate, setWaDate] = useState('');
  const [voiceMin, setVoiceMin] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/users/${user.uid}/services`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setLoadError(d.error || 'Could not load services.'); return; }
      setSvc(d.services);
    } catch (e) { setLoadError(e.message || 'Network error.'); }
  }, [apiFetch, user.uid]);
  useEffect(() => { load(); }, [load]);

  const run = async (key, method, service, body, okText) => {
    setBusy(key); setNotice(null);
    try {
      const res = await apiFetch(`/api/users/${user.uid}/services/${service}`, {
        method, headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setNotice({ type: 'err', text: d.error || 'Failed.' }); return false; }
      if (d.services) setSvc(d.services);
      setNotice({ type: 'ok', text: typeof okText === 'function' ? okText(d.result) : okText });
      return true;
    } catch (e) { setNotice({ type: 'err', text: e.message || 'Network error.' }); return false; }
    finally { setBusy(''); }
  };

  const confirmed = msg => window.confirm(msg);

  if (loadError) return <div className="pricing-status error" style={{ marginTop: 14 }}>✗ {loadError}</div>;
  if (!svc) return <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-2)' }}><span className="spinner" /> Loading services…</div>;

  const creditsCard = (service, title, icon, state, tokens, setTokens, mode, setMode) => (
    <div style={cardStyle}>
      <div style={cardTitle}>{icon} {title}</div>
      <div style={subStyle}>
        {state.unlocked ? <>Balance: <b style={{ color: 'var(--gold)' }}>{fmtNum(state.tokensRemaining)}</b> credits</> : 'Not purchased yet — no credits'}
      </div>
      <div style={rowStyle}>
        {Object.entries(svc.tiers[service]).map(([tier, amount]) => (
          <button key={tier} className="btn btn-ghost btn-sm" disabled={!!busy}
            onClick={() => run(`${service}-${tier}`, 'PUT', service, { tier },
              r => `Added the ${tier} pack to ${title}: ${fmtNum(r.before)} → ${fmtNum(r.after)} credits.`)}>
            + {tier.charAt(0).toUpperCase() + tier.slice(1)} ({fmtNum(amount)})
          </button>
        ))}
      </div>
      <div style={rowStyle}>
        <select className="input" style={{ width: 110 }} value={mode} onChange={e => setMode(e.target.value)}>
          <option value="add">Add</option>
          <option value="set">Set to</option>
        </select>
        <input className="input" type="number" min="0" step="1" placeholder="credits" style={{ width: 130 }} value={tokens} onChange={e => setTokens(e.target.value)} />
        <button className="btn btn-primary btn-sm" disabled={!!busy || tokens === ''}
          onClick={async () => {
            if (mode === 'set' && !confirmed(`Set ${title} balance to exactly ${fmtNum(tokens)} credits? This replaces the current balance.`)) return;
            if (await run(`${service}-custom`, 'PUT', service, { tokens: Number(tokens), mode },
              r => `${title}: ${fmtNum(r.before)} → ${fmtNum(r.after)} credits.`)) setTokens('');
          }}>
          {busy === `${service}-custom` ? 'Saving…' : 'Apply'}
        </button>
      </div>
    </div>
  );

  const wa = svc.whatsapp;
  const v = svc.voice;
  return (
    <div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-2)', marginTop: 10 }}>
        Assign these to <b>{user.orgName || user.name || user.email}</b> without a payment. They behave exactly like a purchase, and each change is logged.
      </div>

      {notice && <div className={`pricing-status ${notice.type === 'ok' ? 'success' : 'error'}`} style={{ marginTop: 12 }}>{notice.type === 'ok' ? '✓ ' : '✗ '}{notice.text}</div>}

      {creditsCard('website', 'Website Studio', '🌐', svc.website, webTokens, setWebTokens, webMode, setWebMode)}
      {creditsCard('app', 'App Studio', '📱', svc.app, appTokens, setAppTokens, appMode, setAppMode)}

      <div style={cardStyle}>
        <div style={cardTitle}>💬 WhatsApp Automation</div>
        <div style={subStyle}>
          {wa.status === 'none' && 'No subscription.'}
          {wa.status === 'active' && <>Active · {wa.plan} · until <b style={{ color: 'var(--gold)' }}>{new Date(wa.expiresAt).toLocaleDateString()}</b>{wa.adminGranted ? ' · set by admin' : ''}</>}
          {wa.status === 'expired' && <>Not active{wa.plan ? ` (was ${wa.plan}` : ''}{wa.expiresAt ? `, ended ${new Date(wa.expiresAt).toLocaleDateString()}` : ''}{wa.plan ? ')' : ''}</>}
        </div>
        <div style={rowStyle}>
          <select className="input" style={{ width: 120 }} value={waPlan} onChange={e => setWaPlan(e.target.value)}>
            <option value="monthly">Monthly</option>
            <option value="annual">Annual</option>
          </select>
          <input className="input" type="date" style={{ width: 160 }} value={waDate} onChange={e => setWaDate(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={!!busy}
            onClick={async () => {
              if (await run('wa', 'PUT', 'whatsapp', { plan: waPlan, expiresAt: waDate || undefined },
                r => `WhatsApp Automation is active (${r.plan}) until ${new Date(r.expiresAt).toLocaleDateString()}.`)) setWaDate('');
            }}>
            {busy === 'wa' ? 'Saving…' : (wa.active ? 'Extend / change' : 'Activate')}
          </button>
          {wa.status !== 'none' && (
            <button className="btn btn-ghost btn-sm" disabled={!!busy} style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
              onClick={() => confirmed('Switch off WhatsApp Automation for this company now?') && run('wa-off', 'DELETE', 'whatsapp', null, 'WhatsApp Automation switched off.')}>
              Switch off
            </button>
          )}
        </div>
        <div style={{ ...subStyle, marginTop: 6, marginBottom: 0 }}>Leave the date empty to extend from today (or from the current end date): 1 month for Monthly, 12 for Annual.</div>
      </div>

      <div style={cardStyle}>
        <div style={cardTitle}>📞 Astric Voice</div>
        <div style={subStyle}>
          <b style={{ color: 'var(--gold)' }}>{fmtNum(v.remaining)}</b> minutes left · {fmtNum(v.minutesPurchased)} purchased · {fmtNum(v.minutesUsed)} used · trial {v.trialClaimed ? 'already used' : 'available'}
        </div>
        <div style={rowStyle}>
          <input className="input" type="number" step="1" placeholder="minutes (+ add / − remove)" style={{ width: 210 }} value={voiceMin} onChange={e => setVoiceMin(e.target.value)} />
          <button className="btn btn-primary btn-sm" disabled={!!busy || voiceMin === ''}
            onClick={async () => {
              if (Number(voiceMin) < 0 && !confirmed(`Remove ${fmtNum(-Number(voiceMin))} voice minutes from this company?`)) return;
              if (await run('voice', 'PUT', 'voice', { minutes: Number(voiceMin) },
                r => `Astric Voice: ${fmtNum(r.before)} → ${fmtNum(r.after)} minutes left.`)) setVoiceMin('');
            }}>
            {busy === 'voice' ? 'Saving…' : 'Apply'}
          </button>
          <button className="btn btn-ghost btn-sm" disabled={!!busy}
            onClick={() => run('trial', 'PUT', 'voice', { trialClaimed: !v.trialClaimed },
              () => (v.trialClaimed ? 'The one-time trial can be bought again.' : 'The one-time trial is now marked as used.'))}>
            {v.trialClaimed ? 'Allow trial again' : 'Mark trial used'}
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoBox({ title, rows }) {
  return (
    <div style={{
      background: 'rgba(127,127,127,0.08)',
      borderRadius: 16,
      padding: 16,
      minHeight: 180,
    }}>
      <h3 style={{ marginTop: 0, marginBottom: 12 }}>{title}</h3>
      <div style={{ display: 'grid', gap: 8 }}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 14 }}>
            <span style={{ opacity: 0.75 }}>{k}</span>
            <span style={{ textAlign: 'right', wordBreak: 'break-word' }}>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}