import express from 'express';
import cors from 'cors';
import path from 'path';
import { sequelize, User, Lesson } from './models/index.js';
import authRoutes from './routes/authRoutes.js';
import lessonRoutes from './routes/lessonRoutes.js';
import progressRoutes from './routes/progressRoutes.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/lessons', lessonRoutes);
app.use('/api/progress', progressRoutes);

app.get('/api/demo-student', async (req, res) => {
  try {
    const [student] = await User.findOrCreate({
      where: { email: 'aditri@included.edu' },
      defaults: { name: 'Aditri', role: 'student', learningPreference: 'reading' }
    });
    res.json(student);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

sequelize.sync({ alter: true })
  .then(async () => {
    const tableName = Lesson.getTableName();
    await sequelize.query(`
      ALTER TABLE "${tableName}"
      ALTER COLUMN "visualUrl" TYPE TEXT,
      ALTER COLUMN "audioUrl" TYPE TEXT;
    `).catch((err) => console.warn('Column alter note:', err.message));

    console.log('PostgreSQL Database Connected & Models Synchronized.');

    await User.findOrCreate({
      where: { email: 'aditri@included.edu' },
      defaults: { name: 'Aditri', role: 'student', learningPreference: 'reading' }
    });

    const lessonCount = await Lesson.count();
    if (lessonCount === 0) {
      await Lesson.create({
        title: 'Understanding Ecosystems & Biodiversity',
        subject: 'Science',
        content: 'An ecosystem is a geographical area where plants, animals, and other organisms work together to form a bubble of life. Ecosystems contain biotic or living parts, as well as abiotic factors, or nonliving parts.',
        pdfSummary: 'Quick Overview: Ecosystems are communities where living organisms (plants, animals) interact with non-living elements (sunlight, water, soil) to sustain life.',
        visualUrl: 'https://www.w3schools.com/html/mov_bbb.mp4',
        audioUrl: 'https://www.w3schools.com/html/horse.mp3',
        interactiveQuiz: [
          { q: 'What is an abiotic component?', options: ['Plants', 'Sunlight', 'Animals'], answer: 1 }
        ]
      });
    }

    app.listen(PORT, () => console.log(`IncludEd Backend running on http://localhost:${PORT}`));
  })
  .catch((err) => console.error('Database Connection Error:', err));