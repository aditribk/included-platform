import express from 'express';
import bcrypt from 'bcryptjs';
import { Op } from 'sequelize';
import { User } from '../models/index.js';

const router = express.Router();

function normalizeEmail(rawEmail) {
  const clean = rawEmail.trim().toLowerCase();
  const [local, domain] = clean.split('@');
  if (!domain) return clean;
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const canonicalLocal = local.split('+')[0].replace(/\./g, '');
    return `${canonicalLocal}@gmail.com`;
  }
  return clean;
}

router.post('/register', async (req, res) => {
  try {
    const { name, email, institutionalId, password, role, grade, learningPreference, linkedStudentEmail } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Name, email, password, and role are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    const cleanId = institutionalId ? institutionalId.trim().toUpperCase() : null;

    const duplicateConditions = [{ email: normalizedEmail }];
    if (cleanId) {
      duplicateConditions.push({ institutionalId: cleanId });
    }

    const existingUser = await User.findOne({
      where: { [Op.or]: duplicateConditions }
    });

    if (existingUser) {
      if (existingUser.email === normalizedEmail) {
        return res.status(409).json({
          error: 'An account with this email already exists. Please switch to Sign In.'
        });
      }
      return res.status(409).json({
        error: `ID "${cleanId}" is already registered to another account. Please Sign In instead.`
      });
    }

    const sameNameRole = await User.findOne({
      where: {
        name: { [Op.iLike]: name.trim() },
        role
      }
    });
    if (sameNameRole) {
      return res.status(409).json({
        error: `A ${role} account for "${name.trim()}" already exists (${sameNameRole.email}). Please Sign In instead.`
      });
    }

    let cleanStudentEmail = null;
    if (role === 'parent') {
      if (!linkedStudentEmail) {
        return res.status(400).json({ error: 'Please enter your child’s registered student email.' });
      }
      cleanStudentEmail = normalizeEmail(linkedStudentEmail);
      const student = await User.findOne({ where: { email: cleanStudentEmail, role: 'student' } });
      if (!student) {
        return res.status(404).json({
          error: `No student account found with email "${cleanStudentEmail}". Register the student first.`
        });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      institutionalId: cleanId,
      password: hashedPassword,
      role,
      grade: role === 'student' && grade ? grade.trim() : null,
      learningPreference: learningPreference || 'visual',
      linkedStudentEmail: cleanStudentEmail
    });

    const { password: _, ...safeUser } = user.toJSON();
    res.status(201).json(safeUser);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'This email or ID is already registered. Please Sign In.' });
    }
    res.status(400).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    const user = await User.findOne({ where: { email: normalizedEmail } });
    if (!user || !user.password) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const { password: _, ...safeUser } = user.toJSON();
    res.json(safeUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { email, institutionalId, newPassword } = req.body;
    if (!email || !institutionalId || !newPassword) {
      return res.status(400).json({ error: 'Email, Roll No./ID, and new password are required.' });
    }

    const normalizedEmail = normalizeEmail(email);
    const cleanId = institutionalId.trim().toUpperCase();

    const user = await User.findOne({
      where: {
        email: normalizedEmail,
        institutionalId: cleanId
      }
    });

    if (!user) {
      return res.status(404).json({
        error: 'No account matched that Email and Roll No./ID combination.'
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ message: 'Password reset successful! You can now sign in with your new password.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/preferences/:id', async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const { fontSize, highContrast, dyslexiaFont, speechRate, learningPreference } = req.body;
    if (typeof fontSize === 'number') user.fontSize = fontSize;
    if (typeof highContrast === 'boolean') user.highContrast = highContrast;
    if (typeof dyslexiaFont === 'boolean') user.dyslexiaFont = dyslexiaFont;
    if (typeof speechRate === 'number') user.speechRate = speechRate;
    if (typeof learningPreference === 'string') user.learningPreference = learningPreference;

    await user.save();
    const { password: _, ...safeUser } = user.toJSON();
    res.json(safeUser);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/student-by-email/:email', async (req, res) => {
  try {
    const student = await User.findOne({
      where: { email: normalizeEmail(req.params.email), role: 'student' },
      attributes: ['id', 'name', 'email', 'institutionalId', 'grade', 'learningPreference']
    });
    if (!student) return res.status(404).json({ error: 'Linked student not found.' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;