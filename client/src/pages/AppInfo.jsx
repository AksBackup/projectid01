import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth.jsx';
import './Pricing.css';

// The details shown on the app's Profile → About page. Stored in Firestore `app_config/about`.
// A field left empty means "use the value built into the app".
const TEXT_FIELDS = [
  { key: 'app_name',  label: 'App name',       icon: '✦', color: '#C8A96E', placeholder: 'Λstric',        max: 60 },
  { key: 'version',   label: 'Version',        icon: '#', color: '#0A84FF', placeholder: 'e.g. 4.1.0',    max: 30 },
  { key: 'developer', label: 'Developer name', icon: '⌘', color: '#BF5AF2', placeholder: 'Λstric Tech',   max: 80 },
  { key: 'released',  label: 'Released date',  icon: '◷', color: '#34C759', placeholder: 'e.g. November 2026', max: 40 },
];

const EMPTY = { app_name: '', version: '', developer: '', released: '', description: '', whats_new: '' };

export default function AppInfo() {
  const { apiFetch } = useAuth();

  const [form,    setForm]    = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving,  setSaving]  = useState(false);
  const [status,  setStatus]  = useState(null); // { type: 'success'|'error', msg }
  const [updatedBy, setUpdatedBy] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res  = await apiFetch('/api/app-info');
        const data = await res.json();
        if (res.ok && data.info) {
          const { whats_new, ...rest } = data.info;
          setForm(prev => ({ ...prev, ...rest, whats_new: (whats_new || []).join('\n') }));
          setUpdatedBy(data.updatedBy || null);
        }
      } catch (e) {
        console.error('Failed to load app info:', e);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [apiFetch]);

  function handleChange(key, val) {
    setForm(prev => ({ ...prev, [key]: val }));
    setStatus(null);
  }

  async function handleSave() {
    setSaving(true);
    setStatus(null);
    try {
      const payload = {
        app_name:    form.app_name,
        version:     form.version,
        developer:   form.developer,
        released:    form.released,
        description: form.description,
        // one line per item
        whats_new:   form.whats_new.split('\n').map(s => s.trim()).filter(Boolean),
      };
      const res  = await apiFetch('/api/app-info', { method: 'PUT', body: JSON.stringify(payload) });
      const data = await res.json();
      if (res.ok) {
        setStatus({ type: 'success', msg: 'Saved. The About page in the app updates within about a second.' });
      } else {
        setStatus({ type: 'error', msg: data.error || 'Save failed.' });
      }
    } catch (e) {
      setStatus({ type: 'error', msg: e.message || 'Network error.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pricing-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">About App</h1>
          <p className="page-sub">
            The details shown on the app's Profile → About page. Leave a field empty to use the value built into the app.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="page-loading"><span className="spinner" /> Loading current details…</div>
      ) : (
        <>
          <div className="pricing-grid">
            {TEXT_FIELDS.map(f => (
              <div className="price-field" key={f.key}>
                <div className="price-field-header">
                  <span className="price-field-icon" style={{ color: f.color }}>{f.icon}</span>
                  <label className="price-field-label">{f.label}</label>
                </div>
                <div className="price-field-input-wrap">
                  <input
                    type="text"
                    className="input"
                    value={form[f.key]}
                    maxLength={f.max}
                    onChange={e => handleChange(f.key, e.target.value)}
                    placeholder={f.placeholder}
                    style={{ width: '100%' }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="price-field" style={{ marginTop: 16 }}>
            <div className="price-field-header">
              <span className="price-field-icon" style={{ color: '#0A84FF' }}>¶</span>
              <label className="price-field-label">Description (shown under the details)</label>
            </div>
            <div className="price-field-input-wrap">
              <textarea
                className="input"
                rows={4}
                maxLength={600}
                value={form.description}
                onChange={e => handleChange('description', e.target.value)}
                placeholder="A short paragraph about the app"
                style={{ width: '100%', resize: 'vertical' }}
              />
            </div>
          </div>

          <div className="price-field" style={{ marginTop: 16 }}>
            <div className="price-field-header">
              <span className="price-field-icon" style={{ color: '#34C759' }}>✓</span>
              <label className="price-field-label">What's new in this version (one line per item, up to 12)</label>
            </div>
            <div className="price-field-input-wrap">
              <textarea
                className="input"
                rows={6}
                value={form.whats_new}
                onChange={e => handleChange('whats_new', e.target.value)}
                placeholder={'Products: group leads, customers and projects by what you sell.\nLeads list loads faster and edits stage right from the list.'}
                style={{ width: '100%', resize: 'vertical' }}
              />
            </div>
          </div>

          {status && (
            <div className={`pricing-status ${status.type}`}>
              {status.type === 'success' ? '✓ ' : '✗ '}{status.msg}
            </div>
          )}

          <div className="pricing-actions">
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <><span className="spinner spinner-sm" /> Saving…</> : '↑ Publish to app'}
            </button>
          </div>

          <div className="pricing-info card">
            <div className="card-title">How it works</div>
            <div className="pricing-info-body">
              <div className="info-row">
                <span className="info-icon" style={{ color: '#C8A96E' }}>◎</span>
                <span>Saved in Firestore <code>app_config/about</code>. The app listens to it live, so no app update is needed to change these.</span>
              </div>
              <div className="info-row">
                <span className="info-icon" style={{ color: '#34C759' }}>↻</span>
                <span>An empty field falls back to the value built into the app, so you can't blank out the About page by mistake.</span>
              </div>
              {updatedBy && (
                <div className="info-row">
                  <span className="info-icon" style={{ color: '#0A84FF' }}>⬡</span>
                  <span>Last updated by {updatedBy}.</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
