import { Component } from 'react';

// Without this, an error thrown while rendering any page unmounts the whole app and leaves a blank (on this
// dark theme: black) screen with no explanation. This shows what went wrong and a way back instead.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Admin UI crashed:', error, info && info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#0e0e0e', color: '#f0f0ee', fontFamily: "'Inter', system-ui, sans-serif" }}>
        <div style={{ maxWidth: 520, width: '100%', background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: 24 }}>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>Something went wrong</div>
          <div style={{ fontSize: 13, color: '#aaa', marginBottom: 14, lineHeight: 1.5 }}>
            This page hit an unexpected error. Reloading usually fixes it; if it keeps happening, send the message below to the developer.
          </div>
          <pre style={{ fontSize: 12, background: '#0e0e0e', borderRadius: 8, padding: 12, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: '#f87171', margin: '0 0 16px', maxHeight: 160, overflow: 'auto' }}>
            {String((this.state.error && this.state.error.message) || this.state.error)}
          </pre>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => window.location.reload()} style={{ padding: '9px 16px', borderRadius: 8, border: 0, background: '#C8A96E', color: '#111', fontWeight: 700, cursor: 'pointer' }}>Reload</button>
            <button onClick={() => { localStorage.removeItem('admin_token'); window.location.href = '/login'; }} style={{ padding: '9px 16px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.15)', background: 'transparent', color: '#f0f0ee', cursor: 'pointer' }}>Sign out</button>
          </div>
        </div>
      </div>
    );
  }
}
