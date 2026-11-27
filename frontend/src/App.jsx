import React, { useState } from 'react';
import StudentDashboard from './pages/StudentDashboard';
import TeacherDashboard from './pages/TeacherDashboard';
import ParentDashboard from './pages/ParentDashboard';
import LoginModal from './components/LoginModal';

export default function App() {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('included_user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLogin = (userObj) => {
    localStorage.setItem('included_user', JSON.stringify(userObj));
    setCurrentUser(userObj);
  };

  const handleLogout = () => {
    localStorage.removeItem('included_user');
    document.body.classList.remove('high-contrast');
    document.documentElement.style.fontSize = '16px';
    document.body.style.letterSpacing = 'normal';
    document.body.style.wordSpacing = 'normal';
    setCurrentUser(null);
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: 'var(--bg-canvas, #FAF9F6)',
      color: 'var(--text-primary, #1F2933)',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
    }}>
      {!currentUser ? (
        <LoginModal onLogin={handleLogin} />
      ) : (
        <>
          <div
            className="no-print"
            style={{
              backgroundColor: 'var(--bg-surface, #F3EFEA)',
              color: 'var(--text-primary, #1F2933)',
              borderBottom: '1px solid var(--border-subtle, #E2DCD5)',
              padding: '0.65rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <small style={{ color: 'var(--text-muted, #52606D)' }}>Signed in as:</small>
              <span style={{
                backgroundColor: 'var(--accent-soft, #D8F3DC)',
                color: 'var(--accent-hover, #1B4332)',
                padding: '0.2rem 0.65rem',
                borderRadius: '999px',
                fontSize: '0.85rem',
                fontWeight: '600',
                textTransform: 'capitalize'
              }}>
                {currentUser.name} · {currentUser.role}
              </span>
            </div>

            <button
              onClick={handleLogout}
              style={{
                padding: '0.35rem 0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border-strong, #C8BEB3)',
                backgroundColor: 'var(--bg-elevated, #FFFFFF)',
                color: 'var(--text-primary, #1F2933)',
                fontSize: '0.85rem',
                fontWeight: '500',
                cursor: 'pointer'
              }}
            >
              Log Out / Switch Account
            </button>
          </div>

          <main>
            {currentUser.role === 'student' && (
              <StudentDashboard user={currentUser} onUserUpdate={handleLogin} />
            )}
            {currentUser.role === 'teacher' && (
              <TeacherDashboard user={currentUser} onUserUpdate={handleLogin} />
            )}
            {currentUser.role === 'parent' && (
              <ParentDashboard user={currentUser} onUserUpdate={handleLogin} />
            )}
          </main>
        </>
      )}
    </div>
  );
}