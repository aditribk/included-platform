import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { Lesson, User } from '../models/index.js';

const require = createRequire(import.meta.url);
const pdfParseModule = require('pdf-parse');

const router = express.Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`)
});
const upload = multer({ storage });

function cleanExtractedPdfText(raw) {
  return (raw || '')
    .replace(/--\s*\d+\s*of\s*\d+\s*--/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function extractPdfTextFromBuffer(buffer) {
  if (typeof pdfParseModule === 'function') {
    const parsed = await pdfParseModule(buffer);
    return cleanExtractedPdfText(parsed?.text);
  }
  if (pdfParseModule?.PDFParse) {
    const parser = new pdfParseModule.PDFParse({ data: buffer });
    const parsed = await parser.getText();
    await parser.destroy();
    return cleanExtractedPdfText(parsed?.text);
  }
  return '';
}

async function generateAccessibleSummary(rawText, title, subject) {
  const clean = cleanExtractedPdfText(rawText);
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && clean.length > 30) {
    try {
      const prompt = `Summarize the following lesson text for a student with special educational needs in 2 clear, simple sentences for the overview, followed by 3 distinct short bullet-point takeaways that do not repeat the overview word-for-word. Keep the tone encouraging and easy to understand.\n\nTitle: ${title}\nSubject: ${subject}\nContent:\n${clean.slice(0, 12000)}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        }
      );

      if (response.ok) {
        const data = await response.json();
        const aiText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (aiText) return aiText.trim();
      }
    } catch (err) {
      console.warn('Gemini summary fallback triggered:', err.message);
    }
  }

  if (clean.length > 0) {
    const segments = clean
      .split(/(?<=[.!?])\s+|[●•▪]\s+/)
      .map((s) => s.replace(/^[●•▪\-\d.)\s]+/, '').trim())
      .filter((s) => s.length > 20);

    const uniqueSegments = [...new Set(segments)];
    const overview = uniqueSegments.slice(0, 2).join(' ') || clean.slice(0, 240);
    const remaining = uniqueSegments.slice(2, 5);
    const takeawaySource = remaining.length > 0 ? remaining : uniqueSegments.slice(0, 3);
    const takeaways = takeawaySource.map((s) => `• ${s}`).join('\n');

    return `Quick Overview (${title}): ${overview}\n\nKey Takeaways:\n${takeaways}`;
  }

  return `Quick Overview (${title}): Core concepts and simplified study notes for ${subject}.`;
}

function buildDefaultQuiz(title, subject, content) {
  const firstSentence = content.split(/(?<=[.!?])\s+/)[0]?.slice(0, 90) || `Core principles of ${subject}`;
  return [
    {
      q: `What is the main subject area of "${title}"?`,
      options: [subject, 'Unrelated History', 'Physical Education'],
      answer: 0
    },
    {
      q: `Which statement best matches the lesson "${title}"?`,
      options: ['Skip the reading material', firstSentence, 'None of the above'],
      answer: 1
    }
  ];
}

router.post('/summarize-pdf', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No PDF file uploaded.' });
    }

    const title = req.body.title || req.file.originalname.replace(/\.pdf$/i, '');
    const subject = req.body.subject || 'General';
    let extractedText = '';

    try {
      const buffer = fs.readFileSync(req.file.path);
      extractedText = await extractPdfTextFromBuffer(buffer);
    } catch (err) {
      console.warn('PDF parse warning:', err.message);
    } finally {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
    }

    const summary = await generateAccessibleSummary(extractedText, title, subject);
    res.json({
      summary,
      extractedText: extractedText.slice(0, 50000)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const allLessons = await Lesson.findAll({ order: [['createdAt', 'DESC']] });
    const { studentId } = req.query;

    if (!studentId) {
      return res.json(allLessons);
    }

    const student = await User.findByPk(studentId);
    if (!student) {
      return res.json(allLessons);
    }

    const studentGrade = (student.grade || '').trim().toLowerCase();

    const filtered = allLessons.filter((lesson) => {
      if (!lesson.targetType || lesson.targetType === 'all') return true;
      if (lesson.targetType === 'grade') {
        return studentGrade && (lesson.targetGrade || '').trim().toLowerCase() === studentGrade;
      }
      if (lesson.targetType === 'students') {
        const ids = Array.isArray(lesson.assignedStudentIds) ? lesson.assignedStudentIds : [];
        return ids.includes(student.id);
      }
      return true;
    });

    res.json(filtered);
  } catch (err) {
    console.error('GET /api/lessons error:', err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/', upload.single('file'), async (req, res) => {
  try {
    const title = req.body.title || 'Untitled Lesson';
    const subject = req.body.subject || 'General';
    const targetType = ['all', 'grade', 'students'].includes(req.body.targetType)
      ? req.body.targetType
      : 'all';
    const targetGrade = targetType === 'grade' ? (req.body.targetGrade || '').trim() : null;

    let assignedStudentIds = [];
    if (targetType === 'students' && req.body.assignedStudentIds) {
      try {
        const parsedIds = JSON.parse(req.body.assignedStudentIds);
        if (Array.isArray(parsedIds)) assignedStudentIds = parsedIds;
      } catch {
        assignedStudentIds = [];
      }
    }

    let finalSummary = (req.body.summary || '').trim();
    let extractedContent = cleanExtractedPdfText(req.body.content);
    let visualUrl = null;
    let audioUrl = null;

    if (req.file) {
      const baseUrl = process.env.RENDER_EXTERNAL_URL || 'http://localhost:5000';
      const fileUrl = `${baseUrl}/uploads/${encodeURIComponent(req.file.filename)}`;
      const isPdf = req.file.mimetype === 'application/pdf' || /\.pdf$/i.test(req.file.originalname);

      if (isPdf) {
        try {
          const buffer = fs.readFileSync(req.file.path);
          visualUrl = `data:application/pdf;base64,${buffer.toString('base64')}`;
          const text = await extractPdfTextFromBuffer(buffer);
          if (text && text.length > 0) {
            extractedContent = text.slice(0, 50000);
          }
        } catch (pdfErr) {
          console.warn('PDF text extraction skipped:', pdfErr.message);
          visualUrl = fileUrl;
        } finally {
          if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
          }
        }
        if (!finalSummary) {
          finalSummary = await generateAccessibleSummary(extractedContent, title, subject);
        }
      } else if (req.file.mimetype.startsWith('video/') || req.file.mimetype.startsWith('image/')) {
        visualUrl = fileUrl;
      } else if (req.file.mimetype.startsWith('audio/')) {
        audioUrl = fileUrl;
      }
    }

    if (!extractedContent) {
      extractedContent = finalSummary || `Accessible lesson material for ${title} in ${subject}.`;
    }

    let parsedQuiz = null;
    if (req.body.interactiveQuiz) {
      try {
        const candidate = JSON.parse(req.body.interactiveQuiz);
        if (Array.isArray(candidate) && candidate.length > 0) {
          parsedQuiz = candidate;
        }
      } catch {
        parsedQuiz = null;
      }
    }

    const lesson = await Lesson.create({
      title,
      subject,
      content: extractedContent,
      pdfSummary: finalSummary,
      visualUrl,
      audioUrl,
      interactiveQuiz: parsedQuiz || buildDefaultQuiz(title, subject, extractedContent),
      targetType,
      targetGrade,
      assignedStudentIds
    });

    res.status(201).json(lesson);
  } catch (err) {
    console.error('POST /api/lessons error:', err);
    res.status(400).json({ error: err.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Lesson.destroy({ where: { id: req.params.id } });
    if (!deleted) return res.status(404).json({ error: 'Lesson not found' });
    res.json({ message: 'Lesson deleted' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;