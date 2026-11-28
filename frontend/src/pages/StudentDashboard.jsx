import React, { useState, useEffect } from 'react';
import AccessibilityBar from '../components/AccessibilityBar';
import AiTutor from '../components/AiTutor.jsx';
import { API_BASE_URL } from '../config.jsx';

export default function StudentDashboard({ user, onUserUpdate }) {
  const [selectedMode, setSelectedMode] = useState(user?.learningPreference || 'visual');
  const [lessons, setLessons] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  const isPdfUrl = (url) =>
    Boolean(url && (/\.pdf(\?.*)?$/i.test(url) || url.startsWith('data:application/pdf')));

  useEffect(() => {
    const query = user?.id ? `?studentId=${encodeURIComponent(user.id)}` : '';
    fetch(`${API_BASE_URL}/api/lessons${query}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setLessons(data);
          setActiveIndex(0);
          const first = data[0];
          if (isPdfUrl(first?.visualUrl)) {
            setSelectedMode('reading');
          } else if (first?.visualUrl) {
            setSelectedMode('visual');
          } else if (first?.audioUrl) {
            setSelectedMode('audio');
          } else if (first?.pdfSummary) {
            setSelectedMode('reading');
          }
        } else {
          setLessons([]);
        }
      })
      .catch((err) => console.error('Lessons fetch error:', err));
  }, [user?.id]);

  const current = lessons[activeIndex];
  const activeLesson = {
    id: current?.id,
    title: current?.title || "Understanding Ecosystems & Biodiversity",
    subject: current?.subject || "Science",
    visualUrl: current?.visualUrl || (current ? null : "https://www.w3schools.com/html/mov_bbb.mp4"),
    audioUrl: current?.audioUrl || "https://www.w3schools.com/html/horse.mp3",
    pdfSummary: current?.pdfSummary || "Quick Overview: Ecosystems are communities where living organisms (plants, animals) interact with non-living elements (sunlight, water, soil) to sustain life.",
    readingText: current?.content || "An ecosystem is a geographical area where plants, animals, and other organisms work together to form a bubble of life. Ecosystems contain biotic or living parts, as well as abiotic factors, or nonliving parts.",
    interactiveQuiz: Array.isArray(current?.interactiveQuiz) && current.interactiveQuiz.length > 0
      ? current.interactiveQuiz
      : [{ q: "What is an abiotic component?", options: ["Plants", "Sunlight", "Animals"], answer: 1 }]
  };

  const isPdfLesson = isPdfUrl(activeLesson.visualUrl);
  const isImageFile = /\.(png|jpe?g|gif|webp|svg)$/i.test(activeLesson.visualUrl || '');

  const handleLessonChange = (newIndex) => {
    setActiveIndex(newIndex);
    setSelectedAnswers({});
    setQuizResult(null);

    const nextLesson = lessons[newIndex];
    if (isPdfUrl(nextLesson?.visualUrl)) {
      setSelectedMode('reading');
    } else if (nextLesson?.visualUrl) {
      setSelectedMode('visual');
    } else if (nextLesson?.audioUrl) {
      setSelectedMode('audio');
    } else if (nextLesson?.pdfSummary) {
      setSelectedMode('reading');
    }
  };

  const handleOpenPdfInNewTab = () => {
    if (!activeLesson.visualUrl) return;
    if (activeLesson.visualUrl.startsWith('data:application/pdf')) {
      const base64 = activeLesson.visualUrl.split(',')[1];
      const byteChars = atob(base64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i += 1) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } else {
      window.open(activeLesson.visualUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleQuizSubmit = async () => {
    const questions = activeLesson.interactiveQuiz;
    const answeredCount = Object.keys(selectedAnswers).length;

    if (answeredCount < questions.length) {
      return alert(`Please answer all ${questions.length} question(s) before submitting.`);
    }

    let correctCount = 0;
    questions.forEach((item, idx) => {
      if (selectedAnswers[idx] === item.answer) correctCount += 1;
    });

    const score = Math.round((correctCount / questions.length) * 100);
    setQuizResult({ correctCount, total: questions.length, score });

    try {
      if (user?.id && activeLesson.id) {
        const res = await fetch(`${API_BASE_URL}/api/progress/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            studentId: user.id,
            lessonId: activeLesson.id,
            status: score >= 70 ? 'completed' : 'needs_practice',
            score
          })
        });
        if (!res.ok) throw new Error('Failed to save quiz progress');
      }
    } catch (err) {
      alert('Error saving score: ' + err.message);
    }
  };

  const renderPdfViewer = () => (
    <div style={{ marginTop: '0.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <strong>📄 Full Lesson Document (PDF)</strong>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a
            href={activeLesson.visualUrl}
            download={`${activeLesson.title.replace(/\s+/g, '_')}.pdf`}
            className="btn-primary"
            style={{ padding: '0.4rem 0.9rem', fontSize: '0.85rem', textDecoration: 'none' }}
          >
            ⬇️ Download PDF
          </a>
          <button
            type="button"
            onClick={handleOpenPdfInNewTab}
            style={{
              padding: '0.4rem 0.9rem',
              fontSize: '0.85rem',
              borderRadius: '8px',
              border: '1px solid var(--accent-primary)',
              backgroundColor: 'var(--bg-elevated)',
              color: 'var(--accent-primary)',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            ↗️ Open in New Tab
          </button>
        </div>
      </div>
      <object
        data={activeLesson.visualUrl}
        type="application/pdf"
        width="100%"
        height="620px"
        style={{ border: '1px solid var(--border-subtle)', borderRadius: '10px', backgroundColor: '#fff', display: 'block' }}
      >
        <iframe
          src={activeLesson.visualUrl}
          title={activeLesson.title}
          width="100%"
          height="620px"
          style={{ border: 'none', borderRadius: '10px' }}
        />
      </object>
    </div>
  );

  return (
    <div>
      <AccessibilityBar
        textToRead={`${activeLesson.title}. ${activeLesson.pdfSummary} ${activeLesson.readingText}`}
        user={user}
        onUserUpdate={onUserUpdate}
      />

      <main className="container">
        <header style={{ marginBottom: '1.75rem' }}>
          <h1 style={{ margin: '0 0 0.35rem 0', color: 'var(--text-primary)' }}>
            Welcome, {user?.name || 'Student'}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            {user?.grade ? `${user.grade} · ` : ''}Select your preferred learning mode to explore your assigned lessons.
          </p>
        </header>

        {lessons.length > 1 && (
          <section className="card">
            <label htmlFor="lessonSelect" style={{ fontWeight: '600', display: 'block', marginBottom: '0.5rem' }}>
              Your Assigned Lessons ({lessons.length})
            </label>
            <select
              id="lessonSelect"
              value={activeIndex}
              onChange={(e) => handleLessonChange(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '0.7rem 0.9rem',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                backgroundColor: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                fontSize: '1rem'
              }}
            >
              {lessons.map((l, idx) => (
                <option key={l.id || idx} value={idx}>
                  {l.title} ({l.subject})
                </option>
              ))}
            </select>
          </section>
        )}

        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>Learning Mode Selector</h2>
          <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
            {['visual', 'audio', 'reading', 'interactive'].map((mode) => {
              const isActive = selectedMode === mode;
              return (
                <button
                  key={mode}
                  onClick={() => setSelectedMode(mode)}
                  style={{
                    padding: '0.7rem 1.25rem',
                    fontSize: '0.95rem',
                    textTransform: 'capitalize',
                    fontWeight: isActive ? '600' : '500',
                    border: isActive
                      ? '1px solid var(--accent-primary)'
                      : '1px solid var(--border-subtle)',
                    borderRadius: '10px',
                    backgroundColor: isActive
                      ? 'var(--accent-primary)'
                      : 'var(--bg-elevated)',
                    color: isActive
                      ? 'var(--text-inverse)'
                      : 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                >
                  {mode === 'visual' && '📹 Visual Mode'}
                  {mode === 'audio' && '🎧 Audio Mode'}
                  {mode === 'reading' && '📖 Reading Mode'}
                  {mode === 'interactive' && '🧩 Interactive Mode'}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card">
          <span className="badge-sage">
            {activeLesson.subject}
          </span>
          <h2 style={{ marginTop: '0.65rem', marginBottom: 0 }}>
            {activeLesson.title}
          </h2>

          <div style={{ marginTop: '1.5rem' }}>
            {selectedMode === 'visual' && (
              <div style={{
                backgroundColor: 'var(--bg-elevated)',
                padding: '0.75rem',
                borderRadius: '12px',
                border: '1px solid var(--border-subtle)'
              }}>
                {isPdfLesson ? (
                  renderPdfViewer()
                ) : isImageFile ? (
                  <img
                    src={activeLesson.visualUrl}
                    alt={`${activeLesson.title} visual learning diagram`}
                    style={{
                      width: '100%',
                      maxHeight: '460px',
                      objectFit: 'contain',
                      borderRadius: '8px',
                      display: 'block',
                      margin: '0 auto'
                    }}
                  />
                ) : activeLesson.visualUrl ? (
                  <video key={activeLesson.visualUrl} controls width="100%" style={{ borderRadius: '8px', maxHeight: '400px', display: 'block' }}>
                    <source src={activeLesson.visualUrl} type="video/mp4" />
                    Your browser does not support video playback.
                  </video>
                ) : (
                  <p style={{ margin: '1rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                    No video or image attached to this lesson. Switch to <strong>Reading Mode</strong> to view the lesson material.
                  </p>
                )}
              </div>
            )}

            {selectedMode === 'audio' && (
              <div style={{
                padding: '2rem',
                textAlign: 'center',
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px'
              }}>
                <p style={{ marginTop: 0, color: 'var(--text-muted)', fontWeight: '500' }}>
                  Click play to listen to the audio lesson narrative:
                </p>
                <audio key={activeLesson.audioUrl} controls style={{ width: '100%', maxWidth: '540px', marginTop: '0.75rem' }}>
                  <source src={activeLesson.audioUrl} type="audio/mpeg" />
                  Your browser does not support audio playback.
                </audio>
              </div>
            )}

            {selectedMode === 'reading' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {activeLesson.pdfSummary && (
                  <div style={{
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-primary)',
                    borderRadius: '12px',
                    padding: '1.15rem 1.25rem',
                    color: 'var(--accent-hover)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <strong>📄 Lesson PDF Summary</strong>
                      <button
                        type="button"
                        onClick={() => {
                          if ('speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                            const u = new SpeechSynthesisUtterance(activeLesson.pdfSummary);
                            u.rate = user?.speechRate || 0.9;
                            window.speechSynthesis.speak(u);
                          }
                        }}
                        style={{
                          padding: '0.3rem 0.75rem',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          borderRadius: '8px',
                          border: '1px solid var(--accent-primary)',
                          backgroundColor: 'var(--bg-elevated)',
                          color: 'var(--accent-primary)',
                          cursor: 'pointer'
                        }}
                      >
                        🔊 Listen to Summary
                      </button>
                    </div>
                    <p style={{ margin: 0, lineHeight: '1.6', whiteSpace: 'pre-line' }}>{activeLesson.pdfSummary}</p>
                  </div>
                )}

                {isPdfLesson ? (
                  renderPdfViewer()
                ) : (
                  <article className="lesson-reader" style={{ margin: 0, maxWidth: '100%', fontSize: '1.1rem', lineHeight: '1.8' }}>
                    <p style={{ margin: 0 }}>{activeLesson.readingText}</p>
                  </article>
                )}
              </div>
            )}

            {selectedMode === 'interactive' && (
              <div style={{
                backgroundColor: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
                borderRadius: '12px',
                padding: '1.5rem'
              }}>
                {isImageFile && (
                  <div style={{ marginBottom: '1.25rem', textAlign: 'center' }}>
                    <img
                      src={activeLesson.visualUrl}
                      alt={`${activeLesson.title} reference`}
                      style={{
                        maxWidth: '100%',
                        maxHeight: '280px',
                        objectFit: 'contain',
                        borderRadius: '10px',
                        border: '1px solid var(--border-subtle)'
                      }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <h3 style={{ margin: 0, color: 'var(--accent-primary)' }}>
                    Practice Quiz ({activeLesson.interactiveQuiz.length} Questions)
                  </h3>
                  {quizResult && (
                    <span className={quizResult.score >= 70 ? 'badge-sage' : 'badge-amber'}>
                      Score: {quizResult.score}% ({quizResult.correctCount}/{quizResult.total} Correct)
                    </span>
                  )}
                </div>

                {activeLesson.interactiveQuiz.map((item, idx) => (
                  <div key={idx} style={{ marginTop: '1.25rem', paddingTop: idx > 0 ? '1rem' : 0, borderTop: idx > 0 ? '1px solid var(--border-subtle)' : 'none' }}>
                    <p style={{ marginBottom: '0.75rem', fontWeight: '600' }}>
                      Q{idx + 1}: {item.q}
                    </p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      {item.options.map((opt, oIdx) => {
                        const isSelected = selectedAnswers[idx] === oIdx;
                        const isCorrectOpt = quizResult && oIdx === item.answer;
                        const isWrongSelected = quizResult && isSelected && oIdx !== item.answer;

                        return (
                          <label
                            key={oIdx}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '0.75rem 1rem',
                              backgroundColor: isCorrectOpt
                                ? '#dcfce7'
                                : isWrongSelected
                                ? '#fee2e2'
                                : 'var(--bg-canvas)',
                              border: isCorrectOpt
                                ? '1px solid #16a34a'
                                : isWrongSelected
                                ? '1px solid #dc2626'
                                : '1px solid var(--border-subtle)',
                              borderRadius: '8px',
                              cursor: 'pointer'
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center' }}>
                              <input
                                type="radio"
                                name={`quiz-${idx}`}
                                checked={isSelected}
                                onChange={() => {
                                  setSelectedAnswers((prev) => ({ ...prev, [idx]: oIdx }));
                                  setQuizResult(null);
                                }}
                                style={{ marginRight: '0.75rem', accentColor: 'var(--accent-primary)' }}
                              />
                              <span>{opt}</span>
                            </span>
                            {isCorrectOpt && <strong style={{ color: '#15803d', fontSize: '0.85rem' }}>✓ Correct</strong>}
                            {isWrongSelected && <strong style={{ color: '#b91c1c', fontSize: '0.85rem' }}>✗ Incorrect</strong>}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}

                {quizResult && (
                  <div
                    role="status"
                    style={{
                      marginTop: '1.25rem',
                      padding: '0.95rem 1.15rem',
                      borderRadius: '10px',
                      backgroundColor:
                        quizResult.score === 0
                          ? '#fee2e2'
                          : quizResult.score < 70
                          ? '#fef3c7'
                          : 'var(--accent-soft)',
                      border:
                        quizResult.score === 0
                          ? '1px solid #fca5a5'
                          : quizResult.score < 70
                          ? '1px solid #fcd34d'
                          : '1px solid var(--accent-primary)',
                      color:
                        quizResult.score === 0
                          ? '#991b1b'
                          : quizResult.score < 70
                          ? '#92400e'
                          : 'var(--accent-hover)',
                      fontWeight: '600'
                    }}
                  >
                    {quizResult.score === 0 && (
                      <>
                        ❌ Not quite! You got 0 out of {quizResult.total} correct. Check the green highlighted answer above and try again!
                      </>
                    )}
                    {quizResult.score > 0 && quizResult.score < 70 && (
                      <>
                        💡 Good try! You scored {quizResult.score}% ({quizResult.correctCount} out of {quizResult.total}). Review the missed question(s) above and retry to reach 70%+.
                      </>
                    )}
                    {quizResult.score >= 70 && (
                      <>
                        🎉 Great job! You scored {quizResult.score}% ({quizResult.correctCount} out of {quizResult.total}) and your progress is saved to the Parent Portal.
                      </>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleQuizSubmit}
                  className="btn-primary"
                  style={{ marginTop: '1.25rem', padding: '0.7rem 1.4rem' }}
                >
                  {quizResult ? 'Submit Again' : 'Submit Quiz'}
                </button>
              </div>
            )}
          </div>
        </section>

        <AiTutor lesson={activeLesson} />
      </main>
    </div>
  );
}