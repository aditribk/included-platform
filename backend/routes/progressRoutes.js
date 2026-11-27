import express from 'express';
import { Progress, Lesson, User } from '../models/index.js';

const router = express.Router();

// POST /api/progress/update (Student submits quiz score)
router.post('/update', async (req, res) => {
  try {
    const { studentId, lessonId, status, score } = req.body;
    const [progress, created] = await Progress.findOrCreate({
      where: { studentId, lessonId },
      defaults: { status, score }
    });

    if (!created) {
      progress.status = status;
      progress.score = score;
      await progress.save();
    }

    res.json(progress);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// GET /api/progress/student/:studentId (Student & Parent progress lookup)
router.get('/student/:studentId', async (req, res) => {
  try {
    const records = await Progress.findAll({
      where: { studentId: req.params.studentId },
      include: [{ model: Lesson, attributes: ['title', 'subject'] }],
      order: [['updatedAt', 'DESC']]
    });
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/progress/roster (Teacher Student-Progress Roster)
router.get('/roster', async (req, res) => {
  try {
    const students = await User.findAll({
      where: { role: 'student' },
      attributes: ['id', 'name', 'email', 'institutionalId', 'learningPreference'],
      order: [['name', 'ASC']]
    });

    const allProgress = await Progress.findAll({
      include: [{ model: Lesson, attributes: ['id', 'title', 'subject'] }],
      order: [['updatedAt', 'DESC']]
    });

    const roster = students.map((stu) => {
      const records = allProgress.filter((p) => p.studentId === stu.id);
      const averageScore =
        records.length > 0
          ? Math.round(records.reduce((sum, r) => sum + r.score, 0) / records.length)
          : null;

      return {
        ...stu.toJSON(),
        completedCount: records.length,
        averageScore,
        records
      };
    });

    res.json(roster);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/progress/note/:id (Teacher leaves feedback note for Parent Portal)
router.put('/note/:id', async (req, res) => {
  try {
    const record = await Progress.findByPk(req.params.id);
    if (!record) return res.status(404).json({ error: 'Progress record not found.' });

    record.teacherNote = (req.body.teacherNote || '').trim();
    await record.save();

    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;