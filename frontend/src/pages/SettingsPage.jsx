import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { RiSaveLine, RiUserLine, RiSettings3Line } from 'react-icons/ri';
import './Pages.css';

const TONE_OPTIONS = ['professional', 'inspirational', 'educational', 'casual', 'corporate', 'technical'];
const AUDIENCE_OPTIONS = ['novice', 'intermediate', 'expert'];

const SettingsPage = () => {
  const { user, updatePreferences } = useAuth();
  const [prefs, setPrefs] = useState({
    defaultTone: user?.preferences?.defaultTone || 'professional',
    defaultAudienceLevel: user?.preferences?.defaultAudienceLevel || 'intermediate',
    defaultPostingIntervalDays: user?.preferences?.defaultPostingIntervalDays || 3,
  });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setPrefs((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updatePreferences({ ...prefs, defaultPostingIntervalDays: parseInt(prefs.defaultPostingIntervalDays) });
      toast.success('Preferences saved!');
    } catch {
      toast.error('Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your account and default preferences</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', maxWidth: '800px' }}>
        {/* Account Info */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <RiUserLine style={{ fontSize: '1.25rem', color: 'var(--primary)' }} />
            <h2 style={{ fontWeight: 600, fontSize: '1rem' }}>Account Information</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>USERNAME</div>
              <div style={{ fontWeight: 500 }}>{user?.username}</div>
            </div>
            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.25rem' }}>EMAIL</div>
              <div style={{ fontWeight: 500 }}>{user?.email}</div>
            </div>
          </div>
        </div>

        {/* Default Preferences */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
            <RiSettings3Line style={{ fontSize: '1.25rem', color: 'var(--primary)' }} />
            <h2 style={{ fontWeight: 600, fontSize: '1rem' }}>Default Post Preferences</h2>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            These defaults are applied when you create a new project. You can override them per project.
          </p>

          <form onSubmit={handleSave}>
            <div className="form-row">
              <div className="form-group">
                <label>Default Tone</label>
                <select name="defaultTone" value={prefs.defaultTone} onChange={handleChange}>
                  {TONE_OPTIONS.map((t) => (
                    <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                  ))}
                </select>
                <span className="form-hint">The writing style for generated posts</span>
              </div>

              <div className="form-group">
                <label>Default Audience Level</label>
                <select name="defaultAudienceLevel" value={prefs.defaultAudienceLevel} onChange={handleChange}>
                  {AUDIENCE_OPTIONS.map((a) => (
                    <option key={a} value={a}>{a.charAt(0).toUpperCase() + a.slice(1)}</option>
                  ))}
                </select>
                <span className="form-hint">Who reads your LinkedIn posts</span>
              </div>
            </div>

            <div className="form-group" style={{ maxWidth: '240px' }}>
              <label>Default Posting Interval (days)</label>
              <input
                type="number"
                name="defaultPostingIntervalDays"
                min={1}
                max={30}
                value={prefs.defaultPostingIntervalDays}
                onChange={handleChange}
              />
              <span className="form-hint">How often post drafts are generated (1–30 days)</span>
            </div>

            <button type="submit" className="btn btn-primary" disabled={saving} style={{ marginTop: '0.5rem' }}>
              <RiSaveLine /> {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </form>
        </div>

        {/* API Info */}
        <div className="card" style={{ gridColumn: '1 / -1' }}>
          <h2 style={{ fontWeight: 600, fontSize: '1rem', marginBottom: '0.75rem' }}>API Configuration</h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            API keys are configured on the server via environment variables (.env file). They are never exposed to the browser.
            To update your OpenAI key or other configurations, edit the backend <code>.env</code> file and restart the server.
          </p>
          <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', background: 'var(--bg)', borderRadius: 'var(--radius-sm)', fontFamily: 'monospace', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            <div>OPENAI_API_KEY=sk-...****</div>
            <div>MONGODB_URI=mongodb://...</div>
            <div>MAX_POSTS_PER_DAY=10</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
