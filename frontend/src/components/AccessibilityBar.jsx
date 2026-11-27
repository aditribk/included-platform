import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../config.jsx';

export default function AccessibilityBar({ textToRead, user, onUserUpdate }) {
  const [fontSize, setFontSize] = useState(user?.fontSize || 16);
  const [highContrast, setHighContrast] = useState(Boolean(user?.highContrast));
  const [dyslexiaFont, setDyslexiaFont] = useState(Boolean(user?.dyslexiaFont));
  const [speechRate, setSpeechRate] = useState(user?.speechRate || 0.9);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', `${fontSize}px`);
    document.documentElement.style.fontSize = `${fontSize}px`;
  }, [fontSize]);

  useEffect(() => {
    document.body.classList.toggle('high-contrast', highContrast);
  }, [highContrast]);

  useEffect(() => {
    document.body.style.letterSpacing = dyslexiaFont ? '0.06em' : 'normal';
    document.body.style.wordSpacing = dyslexiaFont ? '0.16em' : 'normal';
    document.body.style.lineHeight = dyslexiaFont ? '1.85' : '1.5';
  }, [dyslexiaFont]);

  const persistPreferences = async (updates) => {
    if (!user?.id) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/auth/preferences/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok && onUserUpdate) {
        const updatedUser = await res.json();
        onUserUpdate(updatedUser);
      }
    } catch (err) {
      console.error('Failed to save accessibility preferences:', err);
    }
  };

  const handleZoomIn = () => {
    const next = Math.min(fontSize + 2, 24);
    setFontSize(next);
    persistPreferences({ fontSize: next });
  };

  const handleZoomOut = () => {
    const next = Math.max(fontSize - 2, 14);
    setFontSize(next);
    persistPreferences({ fontSize: next });
  };

  const toggleContrast = () => {
    const next = !highContrast;
    setHighContrast(next);
    persistPreferences({ highContrast: next });
  };

  const toggleDyslexiaSpacing = () => {
    const next = !dyslexiaFont;
    setDyslexiaFont(next);
    persistPreferences({ dyslexiaFont: next });
  };

  const handleRateChange = (e) => {
    const next = Number(e.target.value);
    setSpeechRate(next);
    persistPreferences({ speechRate: next });
  };

  const handleTextToSpeech = () => {
    if (!('speechSynthesis' in window)) {
      alert('Text-to-Speech is not supported in this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const speechText = textToRead || document.body.innerText;
      const utterance = new SpeechSynthesisUtterance(speechText);
      utterance.rate = speechRate;
      utterance.onend = () => setIsSpeaking(false);

      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <nav
      className="no-print"
      aria-label="Accessibility Settings"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-subtle)',
        padding: '0.75rem 1.5rem',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <strong style={{ fontSize: '1.25rem', color: 'var(--accent-primary)', letterSpacing: '-0.02em' }}>
          IncludEd
        </strong>
        <span className="badge-sage" style={{ fontSize: '0.75rem' }}>
          Adaptive Learning
        </span>
      </div>

      <div style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button onClick={handleZoomOut} aria-label="Decrease Font Size" style={btnStyle}>
          A-
        </button>
        <button onClick={handleZoomIn} aria-label="Increase Font Size" style={btnStyle}>
          A+
        </button>

        <button
          onClick={toggleDyslexiaSpacing}
          aria-pressed={dyslexiaFont}
          aria-label="Toggle Dyslexia-Friendly Spacing"
          style={{
            ...btnStyle,
            backgroundColor: dyslexiaFont ? 'var(--accent-soft)' : 'var(--bg-elevated)',
            borderColor: dyslexiaFont ? 'var(--accent-primary)' : 'var(--border-subtle)'
          }}
        >
          📖 Reader Spacing
        </button>

        <button
          onClick={toggleContrast}
          aria-pressed={highContrast}
          aria-label="Toggle High Contrast Mode"
          style={{
            ...btnStyle,
            backgroundColor: highContrast ? 'var(--accent-soft)' : 'var(--bg-elevated)',
            borderColor: highContrast ? 'var(--accent-primary)' : 'var(--border-subtle)'
          }}
        >
          {highContrast ? '☀️ Normal Mode' : '🌙 High Contrast'}
        </button>

        <select
          aria-label="Reading Speed"
          value={speechRate}
          onChange={handleRateChange}
          style={{ ...btnStyle, padding: '0.48rem 0.65rem' }}
        >
          <option value={0.75}>0.75x Slow</option>
          <option value={0.9}>0.9x Clear</option>
          <option value={1.15}>1.15x Normal</option>
        </select>

        <button
          onClick={handleTextToSpeech}
          aria-label="Read Page Text Aloud"
          style={{
            ...btnStyle,
            backgroundColor: isSpeaking ? 'var(--accent-secondary)' : 'var(--accent-primary)',
            color: 'var(--text-inverse)',
            borderColor: isSpeaking ? 'var(--accent-secondary)' : 'var(--accent-primary)'
          }}
        >
          {isSpeaking ? '⏹ Stop Reading' : '🔊 Read Aloud'}
        </button>
      </div>
    </nav>
  );
}

const btnStyle = {
  padding: '0.5rem 0.85rem',
  fontSize: '0.88rem',
  fontWeight: '600',
  border: '1px solid var(--border-subtle)',
  borderRadius: '10px',
  backgroundColor: 'var(--bg-elevated)',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  transition: 'all 0.2s ease'
};