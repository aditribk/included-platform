import React, { useState } from 'react';
import { API_BASE_URL } from '../config.jsx';

export default function LoginModal({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    institutionalId: '',
    grade: 'Grade 11',
    password: '',
    role: 'student',
    learningPreference: 'visual',
    linkedStudentEmail: ''
  });
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (mode === 'reset') {
        const res = await fetch(`${API_BASE_URL}/api/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: formData.email,
            institutionalId: formData.institutionalId,
            newPassword: formData.password
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Password reset failed');

        setSuccessMsg(data.message);
        setFormData((prev) => ({ ...prev, password: '' }));
        setMode('login');
        return;
      }

      const endpoint =
        mode === 'register'
          ? `${API_BASE_URL}/api/auth/register`
          : `${API_BASE_URL}/api/auth/login`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      onLogin(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      backgroundColor: 'var(--bg-canvas, #FAF9F6)'
    }}>
      <div className="card" style={{ width: '100%', maxWidth: '460px', padding: '2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <span className="badge-sage">Accessible Learning Platform</span>
          <h1 style={{ margin: '0.65rem 0 0.25rem 0', fontSize: '1.75rem' }}>IncludEd</h1>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            {mode === 'register'
              ? 'Create your personalized learning account'
              : mode === 'reset'
              ? 'Verify your Email & ID to set a new password'
              : 'Sign in to continue to your portal'}
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
          padding: '0.3rem',
          backgroundColor: 'var(--bg-canvas)',
          borderRadius: '10px',
          border: '1px solid var(--border-subtle)',
          marginBottom: '1.25rem'
        }}>
          <button
            type="button"
            onClick={() => switchMode('login')}
            style={tabStyle(mode === 'login' || mode === 'reset')}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            style={tabStyle(mode === 'register')}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div role="alert" style={{
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            borderRadius: '8px',
            backgroundColor: '#fee2e2',
            color: '#991b1b',
            fontSize: '0.9rem',
            fontWeight: '500'
          }}>
            {error}
          </div>
        )}

        {successMsg && (
          <div role="status" style={{
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            borderRadius: '8px',
            backgroundColor: 'var(--accent-soft)',
            color: 'var(--accent-hover)',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}>
            {successMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="role" style={labelStyle}>I am a...</label>
                <select
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  style={inputStyle}
                >
                  <option value="student">🎓 Student</option>
                  <option value="teacher">👩‍🏫 Teacher / Educator</option>
                  <option value="parent">👪 Parent / Guardian</option>
                </select>
              </div>

              <div>
                <label htmlFor="name" style={labelStyle}>Full Name</label>
                <input
                  id="name"
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={inputStyle}
                />
              </div>
            </>
          )}

          <div>
            <label htmlFor="email" style={labelStyle}>Email Address</label>
            <input
              id="email"
              type="email"
              required
              placeholder="name@example.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              style={inputStyle}
            />
          </div>

          {(mode === 'register' || mode === 'reset') && (
            <div>
              <label htmlFor="institutionalId" style={labelStyle}>
                {mode === 'reset'
                  ? 'Registered Roll No. / Staff ID / Phone'
                  : formData.role === 'student'
                  ? 'Student Roll No. / ID'
                  : formData.role === 'teacher'
                  ? 'Faculty / Staff ID'
                  : 'Parent Phone / Guardian ID'}
              </label>
              <input
                id="institutionalId"
                type="text"
                required
                placeholder={formData.role === 'student' ? 'e.g., STU-101' : 'e.g., ID-101'}
                value={formData.institutionalId}
                onChange={(e) => setFormData({ ...formData, institutionalId: e.target.value })}
                style={inputStyle}
              />
            </div>
          )}

          {mode === 'register' && formData.role === 'student' && (
            <div>
              <label htmlFor="grade" style={labelStyle}>Grade / Class</label>
              <select
                id="grade"
                value={formData.grade}
                onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                style={inputStyle}
              >
                <option value="Grade 1">Grade 1</option>
                <option value="Grade 2">Grade 2</option>
                <option value="Grade 3">Grade 3</option>
                <option value="Grade 4">Grade 4</option>
                <option value="Grade 5">Grade 5</option>
                <option value="Grade 6">Grade 6</option>
                <option value="Grade 7">Grade 7</option>
                <option value="Grade 8">Grade 8</option>
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
                <option value="Grade 12">Grade 12</option>
              </select>
            </div>
          )}

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
              <label htmlFor="password" style={{ ...labelStyle, marginBottom: 0 }}>
                {mode === 'reset' ? 'New Password' : 'Password'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: 'var(--accent-primary)',
                    fontSize: '0.85rem',
                    fontWeight: '600',
                    cursor: 'pointer',
                    padding: 0
                  }}
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="password"
              type="password"
              required
              minLength={4}
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              style={inputStyle}
            />
          </div>

          {mode === 'register' && formData.role === 'student' && (
            <div>
              <label htmlFor="learningPreference" style={labelStyle}>Preferred Learning Mode</label>
              <select
                id="learningPreference"
                value={formData.learningPreference}
                onChange={(e) => setFormData({ ...formData, learningPreference: e.target.value })}
                style={inputStyle}
              >
                <option value="visual">📹 Visual Mode (Videos & Diagrams)</option>
                <option value="audio">🎧 Audio Mode (Narration & TTS)</option>
                <option value="reading">📖 Reading Mode (Summaries & Reader)</option>
                <option value="interactive">🧩 Interactive Mode (Practice Quizzes)</option>
              </select>
            </div>
          )}

          {mode === 'register' && formData.role === 'parent' && (
            <div>
              <label htmlFor="linkedStudentEmail" style={labelStyle}>Child’s Registered Student Email</label>
              <input
                id="linkedStudentEmail"
                type="email"
                required
                placeholder="student@example.com"
                value={formData.linkedStudentEmail}
                onChange={(e) => setFormData({ ...formData, linkedStudentEmail: e.target.value })}
                style={inputStyle}
              />
              <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                Links your monitoring dashboard directly to your child’s progress.
              </small>
            </div>
          )}

          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
            style={{ width: '100%', padding: '0.85rem', fontSize: '1rem', marginTop: '0.35rem' }}
          >
            {loading
              ? 'Please wait...'
              : mode === 'register'
              ? 'Create Account & Enter'
              : mode === 'reset'
              ? 'Reset Password'
              : 'Sign In'}
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => switchMode('login')}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'var(--text-muted)',
                fontSize: '0.9rem',
                cursor: 'pointer'
              }}
            >
              ← Back to Sign In
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

const tabStyle = (active) => ({
  padding: '0.55rem',
  borderRadius: '8px',
  border: 'none',
  fontWeight: '600',
  fontSize: '0.9rem',
  cursor: 'pointer',
  backgroundColor: active ? 'var(--accent-primary)' : 'transparent',
  color: active ? 'var(--text-inverse)' : 'var(--text-muted)'
});

const labelStyle = {
  display: 'block',
  fontWeight: '600',
  fontSize: '0.9rem',
  marginBottom: '0.3rem',
  color: 'var(--text-primary)'
};

const inputStyle = {
  width: '100%',
  padding: '0.7rem 0.9rem',
  fontSize: '0.95rem',
  borderRadius: '10px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-elevated)',
  color: 'var(--text-primary)',
  boxSizing: 'border-box'
};