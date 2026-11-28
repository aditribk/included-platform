import React, { useState, useEffect, useRef } from 'react';
import AccessibilityBar from '../components/AccessibilityBar';
import { API_BASE_URL } from '../config.jsx';

const emptyQuestion = () => ({
  q: '',
  options: ['', '', ''],
  answer: 0
});

export default function TeacherDashboard({ user, onUserUpdate }) {
  const [formData, setFormData] = useState({
    title: '',
    subject: '',
    learningMode: 'visual',
    summary: '',
    content: '',
    targetType: 'all',
    targetGrade: 'Grade 11'
  });
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [quizQuestions, setQuizQuestions] = useState([emptyQuestion()]);
  const [publishedLessons, setPublishedLessons] = useState([]);
  const [roster, setRoster] = useState([]);
  const [noteDrafts, setNoteDrafts] = useState({});
  const [savingNoteId, setSavingNoteId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const fileInputRef = useRef(null);

  const loadLessons = () => {
    fetch(`${API_BASE_URL}/api/lessons`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setPublishedLessons(data);
      })
      .catch((err) => console.error('Load lessons error:', err));
  };

  const loadRoster = () => {
    fetch(`${API_BASE_URL}/api/progress/roster`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setRoster(data);
          const initialNotes = {};
          data.forEach((stu) => {
            stu.records?.forEach((rec) => {
              initialNotes[rec.id] = rec.teacherNote || '';
            });
          });
          setNoteDrafts(initialNotes);
        }
      })
      .catch((err) => console.error('Load roster error:', err));
  };

  useEffect(() => {
    loadLessons();
    loadRoster();
  }, []);

  const isPdfFile = (file) =>
    Boolean(file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)));

  const requestBackendPdfSummary = async (file, title, subject) => {
    setIsSummarizing(true);
    try {
      const payload = new FormData();
      payload.append('file', file);
      payload.append('title', title || file.name.replace(/\.pdf$/i, ''));
      payload.append('subject', subject || 'General');

      const res = await fetch(`${API_BASE_URL}/api/lessons/summarize-pdf`, {
        method: 'POST',
        body: payload
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Summary generation failed');

      setFormData((prev) => ({
        ...prev,
        learningMode: 'reading',
        summary: data.summary || '',
        content: data.extractedText || ''
      }));
    } catch (err) {
      console.error('PDF summary error:', err);
      setFormData((prev) => ({
        ...prev,
        learningMode: 'reading',
        summary: `Quick Overview (${title || file.name}): Key concepts and accessible notes for ${subject || 'this lesson'}.`
      }));
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    setSelectedFile(file);

    if (isPdfFile(file)) {
      await requestBackendPdfSummary(file, formData.title, formData.subject);
    } else if (file && file.type.startsWith('audio/')) {
      setFormData((prev) => ({ ...prev, learningMode: 'audio' }));
    } else if (file) {
      setFormData((prev) => ({ ...prev, learningMode: 'visual' }));
    }
  };

  const toggleStudentSelection = (studentId) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  const updateQuestionText = (qIdx, text) => {
    setQuizQuestions((prev) =>
      prev.map((item, idx) => (idx === qIdx ? { ...item, q: text } : item))
    );
  };

  const updateOptionText = (qIdx, optIdx, text) => {
    setQuizQuestions((prev) =>
      prev.map((item, idx) => {
        if (idx !== qIdx) return item;
        const nextOpts = [...item.options];
        nextOpts[optIdx] = text;
        return { ...item, options: nextOpts };
      })
    );
  };

  const updateCorrectAnswer = (qIdx, optIdx) => {
    setQuizQuestions((prev) =>
      prev.map((item, idx) => (idx === qIdx ? { ...item, answer: optIdx } : item))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.targetType === 'students' && selectedStudentIds.length === 0) {
      return alert('Please select at least one student to assign this lesson.');
    }

    setIsPublishing(true);

    const validQuiz = quizQuestions
      .map((item) => ({
        q: item.q.trim(),
        options: item.options.map((o) => o.trim()).filter(Boolean),
        answer: item.answer
      }))
      .filter((item) => item.q && item.options.length >= 2 && item.answer < item.options.length);

    const payload = new FormData();
    payload.append('title', formData.title);
    payload.append('subject', formData.subject);
    payload.append('learningMode', formData.learningMode);
    payload.append('summary', formData.summary);
    payload.append('targetType', formData.targetType);
    if (formData.targetType === 'grade') {
      payload.append('targetGrade', formData.targetGrade);
    }
    if (formData.targetType === 'students') {
      payload.append('assignedStudentIds', JSON.stringify(selectedStudentIds));
    }
    if (formData.content) payload.append('content', formData.content);
    if (validQuiz.length > 0) {
      payload.append('interactiveQuiz', JSON.stringify(validQuiz));
    }
    if (selectedFile) payload.append('file', selectedFile);

    try {
      const res = await fetch(`${API_BASE_URL}/api/lessons`, {
        method: 'POST',
        body: payload
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server returned ${res.status}`);
      }

      alert(`Lesson "${formData.title}" published and assigned!`);
      setFormData({
        title: '',
        subject: '',
        learningMode: 'visual',
        summary: '',
        content: '',
        targetType: 'all',
        targetGrade: 'Grade 11'
      });
      setSelectedStudentIds([]);
      setQuizQuestions([emptyQuestion()]);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      loadLessons();
    } catch (err) {
      alert('Error publishing lesson: ' + err.message);
    } finally {
      setIsPublishing(false);
    }
  };

  const handleDeleteLesson = async (id, title) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/api/lessons/${id}`, { method: 'DELETE' });
      if (res.ok) loadLessons();
    } catch (err) {
      alert('Failed to delete lesson: ' + err.message);
    }
  };

  const handleSaveTeacherNote = async (progressId) => {
    setSavingNoteId(progressId);
    try {
      const res = await fetch(`${API_BASE_URL}/api/progress/note/${progressId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teacherNote: noteDrafts[progressId] || '' })
      });
      if (!res.ok) throw new Error('Failed to send note');
      loadRoster();
    } catch (err) {
      alert('Error saving note: ' + err.message);
    } finally {
      setSavingNoteId(null);
    }
  };

  const describeAssignment = (lesson) => {
    if (lesson.targetType === 'grade') return `Grade: ${lesson.targetGrade}`;
    if (lesson.targetType === 'students') {
      const count = Array.isArray(lesson.assignedStudentIds) ? lesson.assignedStudentIds.length : 0;
      return `Assigned to ${count} specific student(s)`;
    }
    return 'All Students';
  };

  return (
    <div>
      <AccessibilityBar
        textToRead={`Teacher Portal for ${user?.name || 'Educator'}. Assign lessons to specific grades or students, generate AI summaries, and track student progress.`}
        user={user}
        onUserUpdate={onUserUpdate}
      />
      <main className="container">
        <header style={{ marginBottom: '1.75rem' }}>
          <h1 style={{ margin: '0 0 0.35rem 0', color: 'var(--text-primary)' }}>
            Welcome, {user?.name || 'Educator'}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Assign lessons to specific grades or individual students, auto-generate AI PDF summaries, and monitor student mastery.
          </p>
        </header>

        {/* Student Progress & Class Roster */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.25rem' }}>📊 Student Progress Roster ({roster.length})</h2>
              <small style={{ color: 'var(--text-muted)' }}>
                Track quiz performance, identify struggling students (&lt;70%), and send feedback notes directly to parents.
              </small>
            </div>
            <span className="badge-sage">Class Analytics</span>
          </div>

          {roster.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', marginTop: '1rem', marginBottom: 0 }}>
              No students registered yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1.25rem' }}>
              {roster.map((stu) => {
                const needsAttention = stu.averageScore !== null && stu.averageScore < 70;
                return (
                  <div
                    key={stu.id}
                    style={{
                      padding: '1.1rem',
                      backgroundColor: 'var(--bg-elevated)',
                      border: needsAttention ? '1px solid #f59e0b' : '1px solid var(--border-subtle)',
                      borderRadius: '12px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <strong style={{ fontSize: '1.05rem' }}>{stu.name}</strong>{' '}
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                          ({stu.institutionalId || stu.email}) · {stu.grade || 'Unassigned Grade'} · Mode:{' '}
                          <strong style={{ textTransform: 'capitalize' }}>{stu.learningPreference}</strong>
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <span className="badge-sage">{stu.completedCount} Attempted</span>
                        <span className={needsAttention ? 'badge-amber' : 'badge-sage'}>
                          Avg: {stu.averageScore !== null ? `${stu.averageScore}%` : 'N/A'}
                        </span>
                      </div>
                    </div>

                    {stu.records?.length > 0 && (
                      <div style={{ marginTop: '0.85rem', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {stu.records.map((rec) => (
                          <div
                            key={rec.id}
                            style={{
                              padding: '0.75rem',
                              backgroundColor: 'var(--bg-canvas)',
                              borderRadius: '8px',
                              border: '1px solid var(--border-subtle)'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                              <span style={{ fontWeight: '600', fontSize: '0.9rem' }}>
                                {rec.Lesson?.title || 'Lesson'} —{' '}
                                <span style={{ color: rec.score < 70 ? '#b45309' : 'var(--accent-primary)' }}>
                                  {rec.score}%
                                </span>
                              </span>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                              <input
                                type="text"
                                placeholder="Write feedback or accommodation note for parent..."
                                value={noteDrafts[rec.id] ?? ''}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))
                                }
                                style={{
                                  ...inputStyle,
                                  flex: 1,
                                  minWidth: '220px',
                                  padding: '0.45rem 0.75rem',
                                  fontSize: '0.88rem'
                                }}
                              />
                              <button
                                type="button"
                                disabled={savingNoteId === rec.id}
                                onClick={() => handleSaveTeacherNote(rec.id)}
                                className="btn-primary"
                                style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}
                              >
                                {savingNoteId === rec.id ? 'Saving...' : 'Send Note to Parent'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upload & Assign Learning Material */}
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Upload & Assign Learning Material</h2>
            <span className="badge-sage">Educator Studio</span>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', marginTop: '1.25rem' }}>
            <div>
              <label htmlFor="title" style={labelStyle}>Lesson Title</label>
              <input
                id="title"
                type="text"
                placeholder="e.g., Macros and Functions in C"
                required
                style={inputStyle}
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label htmlFor="subject" style={labelStyle}>Subject / Topic</label>
                <input
                  id="subject"
                  type="text"
                  placeholder="e.g., Computer Science"
                  required
                  style={inputStyle}
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                />
              </div>

              <div>
                <label htmlFor="learningMode" style={labelStyle}>Primary Delivery Mode</label>
                <select
                  id="learningMode"
                  style={inputStyle}
                  value={formData.learningMode}
                  onChange={(e) => setFormData({ ...formData, learningMode: e.target.value })}
                >
                  <option value="visual">📹 Visual Mode</option>
                  <option value="audio">🎧 Audio Mode</option>
                  <option value="reading">📖 Reading Mode</option>
                  <option value="interactive">🧩 Interactive Mode</option>
                </select>
              </div>
            </div>

            {/* Target Audience / Assignment Selector */}
            <div style={{
              padding: '1.1rem',
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px'
            }}>
              <label htmlFor="targetType" style={labelStyle}>🎯 Assign To</label>
              <select
                id="targetType"
                style={inputStyle}
                value={formData.targetType}
                onChange={(e) => setFormData({ ...formData, targetType: e.target.value })}
              >
                <option value="all">🌍 All Students</option>
                <option value="grade">🏫 Specific Grade / Class</option>
                <option value="students">👤 Specific Student(s) (IEP / Individualized)</option>
              </select>

              {formData.targetType === 'grade' && (
                <div style={{ marginTop: '0.85rem' }}>
                  <label htmlFor="targetGrade" style={labelStyle}>Select Grade / Class</label>
                  <select
                    id="targetGrade"
                    style={inputStyle}
                    value={formData.targetGrade}
                    onChange={(e) => setFormData({ ...formData, targetGrade: e.target.value })}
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

              {formData.targetType === 'students' && (
                <div style={{ marginTop: '0.85rem' }}>
                  <span style={{ ...labelStyle, marginBottom: '0.5rem' }}>
                    Choose Students ({selectedStudentIds.length} selected):
                  </span>
                  {roster.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                      No registered students found.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '180px', overflowY: 'auto' }}>
                      {roster.map((stu) => (
                        <label
                          key={stu.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            padding: '0.55rem 0.75rem',
                            backgroundColor: 'var(--bg-elevated)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: '8px',
                            cursor: 'pointer'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(stu.id)}
                            onChange={() => toggleStudentSelection(stu.id)}
                            style={{ accentColor: 'var(--accent-primary)' }}
                          />
                          <span>
                            <strong>{stu.name}</strong> ({stu.institutionalId || stu.email}) · {stu.grade || 'No Grade'}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <label htmlFor="file" style={labelStyle}>Upload File (PDF, MP3, MP4, PNG, JPG)</label>
              <input
                id="file"
                ref={fileInputRef}
                type="file"
                accept=".pdf,.mp3,.mp4,.png,.jpg,.jpeg"
                required
                onChange={handleFileChange}
                style={{
                  ...inputStyle,
                  padding: '0.6rem',
                  cursor: 'pointer'
                }}
              />
            </div>

            <div style={{
              padding: '1.15rem',
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--accent-primary)',
              borderRadius: '12px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <label htmlFor="pdfSummary" style={{ ...labelStyle, marginBottom: 0, color: 'var(--accent-primary)' }}>
                  ✨ AI Lesson / PDF Summary (Editable)
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {isPdfFile(selectedFile) && (
                    <button
                      type="button"
                      disabled={isSummarizing}
                      onClick={() => requestBackendPdfSummary(selectedFile, formData.title, formData.subject)}
                      style={{
                        padding: '0.3rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        borderRadius: '8px',
                        border: '1px solid var(--accent-primary)',
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-primary)',
                        cursor: 'pointer'
                      }}
                    >
                      🔄 Regenerate AI Summary
                    </button>
                  )}
                  <span className="badge-amber">
                    {isPdfFile(selectedFile) ? 'PDF Extracted' : 'Student Reader Notes'}
                  </span>
                </div>
              </div>

              {isSummarizing ? (
                <p style={{ margin: '0.5rem 0', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                  Extracting PDF text and generating accessible AI summary...
                </p>
              ) : (
                <textarea
                  id="pdfSummary"
                  rows="4"
                  placeholder="Upload a PDF to auto-generate an AI summary, or type simplified notes for images/videos..."
                  value={formData.summary}
                  onChange={(e) => setFormData({ ...formData, summary: e.target.value })}
                  style={{ ...inputStyle, lineHeight: '1.6' }}
                />
              )}
            </div>

            <div style={{
              padding: '1.25rem',
              backgroundColor: 'var(--bg-canvas)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '12px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--accent-primary)' }}>
                    🧩 Practice Quiz Builder (Optional)
                  </h3>
                  <small style={{ color: 'var(--text-muted)' }}>
                    Add custom questions below, or leave blank to auto-generate starter questions.
                  </small>
                </div>
                <button
                  type="button"
                  onClick={() => setQuizQuestions((prev) => [...prev, emptyQuestion()])}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid var(--accent-primary)',
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-primary)',
                    fontWeight: '600',
                    cursor: 'pointer'
                  }}
                >
                  + Add Question
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {quizQuestions.map((item, qIdx) => (
                  <div
                    key={qIdx}
                    style={{
                      padding: '1rem',
                      backgroundColor: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                      <strong style={{ fontSize: '0.9rem' }}>Question {qIdx + 1}</strong>
                      {quizQuestions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQuizQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))}
                          style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#b91c1c',
                            fontSize: '0.85rem',
                            fontWeight: '600',
                            cursor: 'pointer'
                          }}
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      placeholder="Enter question prompt..."
                      value={item.q}
                      onChange={(e) => updateQuestionText(qIdx, e.target.value)}
                      style={{ ...inputStyle, marginBottom: '0.65rem' }}
                    />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                      {item.options.map((opt, optIdx) => (
                        <div key={optIdx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <input
                            type="radio"
                            name={`correct-${qIdx}`}
                            checked={item.answer === optIdx}
                            onChange={() => updateCorrectAnswer(qIdx, optIdx)}
                            aria-label={`Mark option ${optIdx + 1} as correct`}
                            style={{ accentColor: 'var(--accent-primary)', cursor: 'pointer' }}
                          />
                          <input
                            type="text"
                            placeholder={`Option ${optIdx + 1}${item.answer === optIdx ? ' (Correct Answer)' : ''}`}
                            value={opt}
                            onChange={(e) => updateOptionText(qIdx, optIdx, e.target.value)}
                            style={{ ...inputStyle, padding: '0.55rem 0.8rem', fontSize: '0.9rem' }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={isSummarizing || isPublishing}
              style={{
                width: '100%',
                padding: '0.85rem',
                fontSize: '1rem',
                marginTop: '0.35rem'
              }}
            >
              {isSummarizing ? 'Generating AI Summary...' : isPublishing ? 'Publishing...' : 'Publish & Assign Material'}
            </button>
          </form>
        </section>

        {/* Published Lessons Management List */}
        <section className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.2rem' }}>
            📚 Published Lessons ({publishedLessons.length})
          </h2>
          {publishedLessons.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>No lessons uploaded yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem' }}>
              {publishedLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    padding: '0.9rem 1.1rem',
                    backgroundColor: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: '10px'
                  }}
                >
                  <div>
                    <strong>{lesson.title}</strong>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      Subject: {lesson.subject} · <strong style={{ color: 'var(--accent-primary)' }}>{describeAssignment(lesson)}</strong> · Quiz: {Array.isArray(lesson.interactiveQuiz) ? lesson.interactiveQuiz.length : 1} Qs
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                    style={{
                      padding: '0.4rem 0.8rem',
                      borderRadius: '8px',
                      border: '1px solid #fecaca',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      fontSize: '0.85rem',
                      fontWeight: '600',
                      cursor: 'pointer'
                    }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontWeight: '600',
  fontSize: '0.95rem',
  color: 'var(--text-primary)',
  marginBottom: '0.35rem'
};

const inputStyle = {
  width: '100%',
  padding: '0.75rem 0.95rem',
  fontSize: '1rem',
  borderRadius: '10px',
  border: '1px solid var(--border-subtle)',
  backgroundColor: 'var(--bg-elevated)',
  color: 'var(--text-primary)',
  boxSizing: 'border-box'
};