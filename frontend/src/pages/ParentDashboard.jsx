import React, { useState, useEffect } from 'react';
import AccessibilityBar from '../components/AccessibilityBar';
import { API_BASE_URL } from '../config.jsx';

export default function ParentDashboard({ user, onUserUpdate }) {
  const [reportData, setReportData] = useState({
    childName: 'Linked Student',
    childId: '',
    learningPreference: 'visual',
    completedLessons: 0,
    averageScore: '0%',
    skillsMastered: [],
    needsPractice: [],
    teacherNotes: []
  });
  const [statusMessage, setStatusMessage] = useState('Loading child progress...');

  useEffect(() => {
    const loadChildProgress = async () => {
      try {
        let student = null;

        if (user?.linkedStudentEmail) {
          const studentRes = await fetch(
            `${API_BASE_URL}/api/auth/student-by-email/${encodeURIComponent(user.linkedStudentEmail)}`
          );
          if (studentRes.ok) {
            student = await studentRes.json();
          }
        }

        if (!student) {
          const fallbackRes = await fetch(`${API_BASE_URL}/api/demo-student`);
          if (fallbackRes.ok) student = await fallbackRes.json();
        }

        if (!student) {
          setStatusMessage('No linked student account found.');
          return;
        }

        const progRes = await fetch(`${API_BASE_URL}/api/progress/student/${student.id}`);
        const records = await progRes.json();

        if (Array.isArray(records) && records.length > 0) {
          const avg = Math.round(records.reduce((acc, r) => acc + r.score, 0) / records.length);
          const mastered = records
            .filter((r) => r.score >= 70)
            .map((r) => `${r.Lesson?.title || 'Completed Lesson'} (${r.score}%)`);
          const practice = records
            .filter((r) => r.score < 70)
            .map((r) => `${r.Lesson?.title || 'Lesson'} — Scored ${r.score}% (Review recommended)`);
          const notes = records
            .filter((r) => r.teacherNote && r.teacherNote.trim().length > 0)
            .map((r) => ({
              lesson: r.Lesson?.title || 'Lesson',
              score: r.score,
              note: r.teacherNote
            }));

          setReportData({
            childName: student.name,
            childId: student.institutionalId || student.email,
            learningPreference: student.learningPreference || 'visual',
            completedLessons: records.length,
            averageScore: `${avg}%`,
            skillsMastered: mastered.length > 0 ? mastered : ['No lessons above 70% yet'],
            needsPractice: practice.length > 0 ? practice : ['All attempted lessons are on track!'],
            teacherNotes: notes
          });
          setStatusMessage('');
        } else {
          setReportData({
            childName: student.name,
            childId: student.institutionalId || student.email,
            learningPreference: student.learningPreference || 'visual',
            completedLessons: 0,
            averageScore: '0%',
            skillsMastered: ['No quizzes completed yet'],
            needsPractice: ['Encourage your child to complete their first interactive lesson quiz!'],
            teacherNotes: []
          });
          setStatusMessage('');
        }
      } catch (err) {
        console.error('Parent report fetch error:', err);
        setStatusMessage('Unable to load student report.');
      }
    };

    loadChildProgress();
  }, [user]);

  return (
    <div>
      <AccessibilityBar
        textToRead={`Progress report for ${reportData.childName}. Completed ${reportData.completedLessons} lessons with an average score of ${reportData.averageScore}.`}
        user={user}
        onUserUpdate={onUserUpdate}
      />

      <main className="container">
        <header style={{
          marginBottom: '1.75rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <h1 style={{ margin: '0 0 0.35rem 0', color: 'var(--text-primary)' }}>
              Parent Monitoring Portal
            </h1>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Tracking milestones for <strong>{reportData.childName}</strong> ({reportData.childId}) · Preferred Mode:{' '}
              <strong style={{ textTransform: 'capitalize' }}>{reportData.learningPreference}</strong>
            </p>
            {statusMessage && (
              <p style={{ marginTop: '0.5rem', color: 'var(--accent-primary)', fontWeight: '500' }}>{statusMessage}</p>
            )}
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="btn-primary no-print"
            style={{ padding: '0.65rem 1.15rem', fontSize: '0.9rem' }}
          >
            🖨️ Print / Export Report
          </button>
        </header>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem', marginBottom: '1.5rem' }}>
          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge-sage">Milestones</span>
            <p style={{ fontSize: '2.25rem', fontWeight: '700', margin: '0.75rem 0 0.25rem 0', color: 'var(--accent-primary)' }}>
              {reportData.completedLessons}
            </p>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Completed Lessons
            </p>
          </div>

          <div className="card" style={{ marginBottom: 0 }}>
            <span className="badge-amber">Performance</span>
            <p style={{ fontSize: '2.25rem', fontWeight: '700', margin: '0.75rem 0 0.25rem 0', color: 'var(--accent-secondary)' }}>
              {reportData.averageScore}
            </p>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.95rem' }}>
              Average Quiz Score
            </p>
          </div>
        </div>

        {/* Teacher Feedback & Accommodation Notes */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>💬 Teacher Notes & Accommodations</h2>
            <span className="badge-sage">Educator Feedback</span>
          </div>

          {reportData.teacherNotes.length === 0 ? (
            <p style={{ marginTop: '0.85rem', marginBottom: 0, color: 'var(--text-muted)' }}>
              No teacher notes added yet. Any feedback left by your child’s teacher will appear here automatically.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
              {reportData.teacherNotes.map((item, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: '1rem 1.15rem',
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-primary)',
                    borderRadius: '10px',
                    color: 'var(--accent-hover)'
                  }}
                >
                  <div style={{ fontWeight: '700', fontSize: '0.92rem', marginBottom: '0.3rem' }}>
                    {item.lesson} (Score: {item.score}%)
                  </div>
                  <p style={{ margin: 0, lineHeight: '1.55' }}>{item.note}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.25rem' }}>Skill Mastery & Focus Areas</h2>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.5rem', marginTop: '1.25rem' }}>
            <div style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '1.25rem'
            }}>
              <h3 style={{ marginTop: 0, fontSize: '1.05rem', color: 'var(--accent-primary)' }}>
                ✅ Mastered Skills (70%+)
              </h3>
              <ul style={{ margin: '0.75rem 0 0 0', paddingLeft: '1.25rem', lineHeight: '1.8' }}>
                {reportData.skillsMastered.map((skill, index) => (
                  <li key={index}>{skill}</li>
                ))}
              </ul>
            </div>

            <div style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px',
              padding: '1.25rem'
            }}>
              <h3 style={{ marginTop: 0, fontSize: '1.05rem', color: 'var(--accent-secondary)' }}>
                🎯 Recommended Practice Areas
              </h3>
              <ul style={{ margin: '0.75rem 0 0 0', paddingLeft: '1.25rem', lineHeight: '1.8' }}>
                {reportData.needsPractice.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}