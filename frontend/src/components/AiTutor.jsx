import React, { useState, useEffect, useRef } from 'react';

export default function AiTutor({ lesson }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    setMessages([
      {
        role: 'assistant',
        text: `Hi! I'm your AI Learning Guide for "${lesson?.title || 'this lesson'}". Type or tap the microphone button to ask a question out loud!`
      }
    ]);
  }, [lesson?.title]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const speakText = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Context-aware definition lookup (skips Wikipedia disambiguation pages)
  const fetchDefinition = async (term, subjectHint = '') => {
    const cleanTerm = term.replace(/[^a-zA-Z0-9\s-]/g, '').trim();
    if (!cleanTerm) return null;

    // 1. Try Wikipedia search biased by lesson subject so "function" resolves to programming/math instead of a disambiguation page
    try {
      const searchQuery = subjectHint && subjectHint.toLowerCase() !== 'general' && subjectHint.toLowerCase() !== 'testing'
        ? `${cleanTerm} ${subjectHint}`
        : cleanTerm;

      const searchRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(searchQuery)}&limit=5&format=json&origin=*`
      );
      if (searchRes.ok) {
        const [, titles] = await searchRes.json();
        for (const candidateTitle of titles || []) {
          const summaryRes = await fetch(
            `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidateTitle)}`
          );
          if (!summaryRes.ok) continue;
          const data = await summaryRes.json();
          if (
            data.type !== 'disambiguation' &&
            data.extract &&
            !data.extract.toLowerCase().includes('may refer to:')
          ) {
            return data.extract.split('. ').slice(0, 2).join('. ') + '.';
          }
        }
      }
    } catch {
      // Fall through to dictionary API
    }

    // 2. Fallback to Free Dictionary API for clear plain-English definitions
    try {
      const dictRes = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanTerm)}`
      );
      if (dictRes.ok) {
        const dictData = await dictRes.json();
        const firstDef = dictData?.[0]?.meanings?.[0]?.definitions?.[0]?.definition;
        if (firstDef) {
          return firstDef;
        }
      }
    } catch {
      // Ignore network failure
    }

    return null;
  };

  const generateSmartReply = async (question) => {
    const q = question.toLowerCase().trim();
    const title = lesson?.title || 'this lesson';
    const subject = lesson?.subject || 'this subject';
    const summary = (lesson?.pdfSummary || '').trim();
    const reading = (lesson?.readingText || '').trim();
    const quizText = Array.isArray(lesson?.interactiveQuiz)
      ? lesson.interactiveQuiz.map((item) => `${item.q} (${item.options.join(', ')})`).join(' ')
      : '';
    const combinedText = `${summary} ${reading} ${quizText}`.trim();

    // 1. Check if student is asking for the meaning/definition of a word or concept
    const defMatch =
      q.match(/what does (.+?) mean\??$/) ||
      q.match(/meaning of (.+?)\??$/) ||
      q.match(/define (.+?)\??$/) ||
      q.match(/what (?:is|are) (?:a |an |the )?(.+?)\??$/);

    if (defMatch && defMatch[1]) {
      const targetWord = defMatch[1].trim();
      if (!['pdf', 'lesson', 'document', 'image', 'picture', 'this', 'it', 'the pdf about'].includes(targetWord)) {
        const definition = await fetchDefinition(targetWord, subject);
        if (definition) {
          return `In simple terms, "${targetWord}" means: ${definition}`;
        }
      }
    }

    // 2. Quick prompt handlers grounded in the uploaded lesson
    if (q.includes('example')) {
      const base = reading || summary || title;
      return `Here is a practical example for "${title}": Imagine applying "${base.slice(0, 120)}" to a real-world ${subject} problem step by step.`;
    }

    if (q.includes('takeaway') || q.includes('summary') || q.includes('about')) {
      return `Here is what "${title}" covers: ${summary || reading}`;
    }

    if (q.includes('simpler')) {
      return `Simplified overview of "${title}": ${summary || reading}`;
    }

    // 3. Search uploaded lesson text & quiz questions for matching keywords
    const stopWords = new Set(['what', 'does', 'mean', 'this', 'that', 'with', 'from', 'about', 'explain', 'give', 'the', 'and', 'for', 'are']);
    const keywords = q
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w));

    const sentences = combinedText.split(/(?<=[.!?])\s+/).filter(Boolean);
    const matched = sentences.filter((s) =>
      keywords.some((kw) => s.toLowerCase().includes(kw))
    );

    if (matched.length > 0) {
      return `From "${title}": ${matched.slice(0, 2).join(' ')}`;
    }

    return `In "${title}" (${subject}): ${summary || reading}`;
  };

  const askGuide = async (questionText, spokenQuery = false) => {
    const query = (questionText || input).trim();
    if (!query || isLoading) return;

    const updatedMessages = [...messages, { role: 'user', text: query }];
    setMessages(updatedMessages);
    setInput('');
    setIsLoading(true);

    try {
      const reply = await generateSmartReply(query);
      setMessages([...updatedMessages, { role: 'assistant', text: reply }]);
      if (spokenQuery || autoSpeak) {
        speakText(reply);
      }
    } catch {
      const fallback = `Based on "${lesson?.title}": ${lesson?.pdfSummary || lesson?.readingText}`;
      setMessages([...updatedMessages, { role: 'assistant', text: fallback }]);
      if (spokenQuery || autoSpeak) speakText(fallback);
    } finally {
      setIsLoading(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: 'Voice input requires Google Chrome or Microsoft Edge.' }
      ]);
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.continuous = false;
    recognition.interimResults = true;

    let capturedText = '';

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let currentTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        currentTranscript += event.results[i][0].transcript;
      }
      capturedText = currentTranscript;
      setInput(currentTranscript);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            text: 'Microphone access is blocked in this embedded window. Open http://localhost:5173 in Chrome or Edge and allow microphone access!'
          }
        ]);
      } else if (event.error !== 'aborted') {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', text: `Voice input couldn't hear anything (${event.error}). Please try speaking again.` }
        ]);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (capturedText.trim()) {
        askGuide(capturedText.trim(), true);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
    }
  };

  const quickPrompts = [
    'Explain this in simpler words',
    'Give me a real-life example',
    'What are the key takeaways?'
  ];

  return (
    <section className="card" aria-label="AI Learning Guide">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.2rem' }}>🤖 AI Learning Guide</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
            }}
            aria-pressed={autoSpeak}
            style={{
              padding: '0.3rem 0.7rem',
              fontSize: '0.8rem',
              fontWeight: '600',
              borderRadius: '999px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: autoSpeak ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              color: autoSpeak ? 'var(--accent-primary)' : 'var(--text-muted)',
              cursor: 'pointer'
            }}
          >
            {autoSpeak ? '🔊 Auto-Speak: ON' : '🔇 Auto-Speak: OFF'}
          </button>
          <span className="badge-sage">Voice & Text Helper</span>
        </div>
      </div>

      <div aria-live="polite" style={{ position: 'absolute', left: '-9999px' }}>
        {isListening ? 'Listening for your voice question...' : ''}
      </div>

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.9rem' }}>
        {quickPrompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => askGuide(prompt)}
            style={{
              padding: '0.45rem 0.85rem',
              fontSize: '0.85rem',
              borderRadius: '999px',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-canvas)',
              color: 'var(--text-primary)',
              cursor: 'pointer'
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      <div
        style={{
          marginTop: '1rem',
          maxHeight: '260px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          padding: '0.85rem',
          backgroundColor: 'var(--bg-canvas)',
          borderRadius: '12px',
          border: '1px solid var(--border-subtle)'
        }}
      >
        {messages.map((msg, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              backgroundColor: msg.role === 'user' ? 'var(--accent-primary)' : 'var(--bg-elevated)',
              color: msg.role === 'user' ? 'var(--text-inverse)' : 'var(--text-primary)',
              border: msg.role === 'user' ? 'none' : '1px solid var(--border-subtle)',
              lineHeight: '1.55'
            }}
          >
            <p style={{ margin: 0 }}>{msg.text}</p>
            {msg.role === 'assistant' && (
              <button
                type="button"
                onClick={() => speakText(msg.text)}
                aria-label="Read AI reply aloud"
                style={{
                  marginTop: '0.45rem',
                  padding: '0.25rem 0.6rem',
                  fontSize: '0.78rem',
                  borderRadius: '6px',
                  border: '1px solid var(--border-subtle)',
                  backgroundColor: 'var(--bg-canvas)',
                  color: 'var(--accent-primary)',
                  cursor: 'pointer'
                }}
              >
                🔊 Listen
              </button>
            )}
          </div>
        ))}
        {isLoading && (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontStyle: 'italic' }}>
            Looking up explanation...
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askGuide();
        }}
        style={{ display: 'flex', gap: '0.6rem', marginTop: '0.9rem', alignItems: 'center' }}
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          aria-label={isListening ? 'Stop voice recording' : 'Ask question by voice'}
          title={isListening ? 'Stop Listening' : 'Speak Your Question'}
          style={{
            padding: '0.7rem 0.95rem',
            fontSize: '1rem',
            fontWeight: '600',
            borderRadius: '10px',
            border: isListening ? '2px solid #dc2626' : '1px solid var(--accent-primary)',
            backgroundColor: isListening ? '#fee2e2' : 'var(--accent-soft)',
            color: isListening ? '#b91c1c' : 'var(--accent-primary)',
            cursor: 'pointer',
            whiteSpace: 'nowrap'
          }}
        >
          {isListening ? '⏹️ Listening...' : '🎙️ Speak'}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isListening ? 'Listening... speak your question now' : "Type or tap Speak (e.g. 'what is a macro' or 'what does function mean')..."}
          aria-label="Ask a question about this lesson"
          style={{
            flex: 1,
            padding: '0.7rem 0.95rem',
            fontSize: '0.95rem',
            borderRadius: '10px',
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-elevated)',
            color: 'var(--text-primary)'
          }}
        />
        <button type="submit" className="btn-primary" style={{ padding: '0.7rem 1.25rem' }}>
          Ask
        </button>
      </form>
    </section>
  );
}