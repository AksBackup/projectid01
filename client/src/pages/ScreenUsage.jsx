// client/src/pages/ScreenUsage.jsx
//
// "Which screens do people actually use?"  Ranked list, with a time range (today / yesterday / 7 / 30 days),
// minutes per visit, number of people, and a trend against the period before it.
//
// Data: GET /api/screen-usage returns, for every day, { screen: { secs, opens, visitors } } plus how many people
// were active that day. Everything below (ranking, averages, trend) is calculated here in the browser, so
// switching the range does not call the server again.
//   secs      total seconds spent on the screen          opens     how many times it was opened
//   visitors  people who used it that day (one person counts once per day)
//   "avg min / visit" = total time ÷ visitors ÷ 60, i.e. minutes per person per day on that screen.
import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.jsx';
import './ScreenUsage.css';

// Friendly names for the app's main tabs; anything else is prettified from its key ("lead-detail" -> "Lead Detail").
const LABELS = {
  home: 'Home', services: 'Services', 'ai-chat': 'AI Assistant', 'team-chat': 'Team Chat', integrations: 'Connect',
  'image-studio': 'Image Studio', voice: 'Astric Voice', 'website-studio': 'Website Studio', whatsapp: 'WhatsApp Automation',
  'app-studio': 'App Studio', billing: 'Billing', profile: 'Profile', leads: 'Leads', customers: 'Customers',
  tasks: 'Tasks', projects: 'Projects', invoices: 'Invoices', finance: 'Finance', employees: 'Employees',
};
const pretty = (k) => LABELS[k] || k.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

const RANGES = [
  { id: 'today',     label: 'Today',        n: 1 },
  { id: 'yesterday', label: 'Yesterday',    n: 1, offset: 1 },
  { id: '7',         label: 'Last 7 days',  n: 7 },
  { id: '30',        label: 'Last 30 days', n: 30 },
];

const fmtMin = (secs) => {
  const m = secs / 60;
  if (m >= 120) return `${(m / 60).toFixed(1)} h`;
  if (m >= 10)  return `${Math.round(m)} min`;
  return `${m.toFixed(1)} min`;
};

/** Adds up the screens of the given days -> { screen: { secs, opens, visitors } } */
function sumDays(byDay, days) {
  const out = {};
  for (const d of days) {
    for (const [name, v] of Object.entries(byDay[d] || {})) {
      const t = (out[name] = out[name] || { secs: 0, opens: 0, visitors: 0 });
      t.secs += v.secs; t.opens += v.opens; t.visitors += v.visitors;
    }
  }
  return out;
}

function Spark({ values, color = '#C8A96E' }) {
  const max = Math.max(1, ...values);
  const w = 90, h = 26, step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export default function ScreenUsage() {
  const { apiFetch } = useAuth();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [range, setRange]     = useState('7');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/screen-usage?days=30');
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Failed to load');
      setData(j);
    } catch (e) { toast.error(e.message || 'Failed to load usage'); }
    finally { setLoading(false); }
  }, [apiFetch]);
  useEffect(() => { load(); }, [load]);

  const view = useMemo(() => {
    if (!data) return null;
    const r = RANGES.find((x) => x.id === range);
    const all = data.days;                                        // oldest -> newest, last item = today
    const end = all.length - (r.offset || 0);                     // exclusive
    const cur = all.slice(Math.max(0, end - r.n), end);
    const prev = all.slice(Math.max(0, end - 2 * r.n), Math.max(0, end - r.n));
    const now = sumDays(data.byDay, cur), before = sumDays(data.byDay, prev);
    const spark = all.slice(-14);
    const rows = Object.entries(now).map(([key, v]) => {
      const p = before[key];
      return {
        key, label: pretty(key), ...v,
        avgMin: v.visitors > 0 ? v.secs / v.visitors / 60 : 0,
        trend: p && p.secs > 0 ? Math.round(((v.secs - p.secs) / p.secs) * 100) : null,       // null = nothing to compare with
        spark: spark.map((d) => ((data.byDay[d] || {})[key]?.secs || 0) / 60),
      };
    }).sort((a, b) => b.secs - a.secs);
    const total = rows.reduce((s, x) => s + x.secs, 0);
    const activeDays = cur.map((d) => data.activeUsers[d] || 0);
    return { rows, total, cur, peakActive: Math.max(0, ...activeDays), avgActive: activeDays.length ? Math.round(activeDays.reduce((a, b) => a + b, 0) / activeDays.length) : 0 };
  }, [data, range]);

  return (
    <div className="su-page">
      <div className="su-head">
        <div>
          <h1>Screen Usage</h1>
          <p>Which parts of the app people spend time in, ranked. Time counts only while the app is open on that screen.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading}>{loading ? 'Loading…' : '↻ Refresh'}</button>
      </div>

      <div className="su-tabs">
        {RANGES.map((r) => (
          <button key={r.id} className={`su-tab ${range === r.id ? 'on' : ''}`} onClick={() => setRange(r.id)}>{r.label}</button>
        ))}
      </div>

      {loading && !data && <div className="su-empty"><span className="spinner" /> Loading…</div>}

      {view && (
        <>
          <div className="su-cards">
            <div className="card su-card"><div className="su-card-v">{view.rows[0] ? view.rows[0].label : '—'}</div><div className="su-card-l">Most used screen</div></div>
            <div className="card su-card"><div className="su-card-v">{fmtMin(view.total)}</div><div className="su-card-l">Total time in the app</div></div>
            <div className="card su-card"><div className="su-card-v">{range === 'today' || range === 'yesterday' ? view.peakActive : view.avgActive}</div><div className="su-card-l">{range === 'today' || range === 'yesterday' ? 'People active' : 'Active people per day (avg)'}</div></div>
          </div>

          {view.rows.length === 0 ? (
            <div className="card su-empty">No usage recorded for this period yet. The app sends usage every few minutes and when it is closed, so today's numbers fill in during the day.</div>
          ) : (
            <div className="card su-table-wrap">
              <table className="su-table">
                <thead>
                  <tr><th>#</th><th>Screen</th><th className="su-share-h">Share of time</th><th>Total time</th><th>Opens</th><th>People</th><th title="Total time ÷ people (per day)">Avg min / visit</th><th>Trend</th><th>14 days</th></tr>
                </thead>
                <tbody>
                  {view.rows.map((r, i) => {
                    const share = view.total > 0 ? (r.secs / view.total) * 100 : 0;
                    return (
                      <tr key={r.key}>
                        <td className="su-rank">{i + 1}</td>
                        <td className="su-name">{r.label}<span className="su-key">{r.key}</span></td>
                        <td className="su-share"><div className="su-bar"><div style={{ width: `${Math.max(2, share)}%` }} /></div><span>{share.toFixed(0)}%</span></td>
                        <td>{fmtMin(r.secs)}</td>
                        <td>{r.opens.toLocaleString()}</td>
                        <td>{r.visitors.toLocaleString()}{view.cur.length > 1 && <span className="su-note"> user-days</span>}</td>
                        <td>{r.avgMin ? r.avgMin.toFixed(1) : '—'}</td>
                        <td className={r.trend === null ? 'su-flat' : r.trend >= 0 ? 'su-up' : 'su-down'}>{r.trend === null ? '—' : `${r.trend >= 0 ? '▲' : '▼'} ${Math.abs(r.trend)}%`}</td>
                        <td><Spark values={r.spark} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="su-foot">Trend compares with the previous {view.cur.length === 1 ? 'day' : `${view.cur.length} days`}. "People" counts one person once per day, so over several days it is user-days. Days are India time.</p>
        </>
      )}
    </div>
  );
}
