import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  email: { type: DataTypes.STRING, unique: true, allowNull: false },
  institutionalId: { type: DataTypes.STRING, unique: true, allowNull: true },
  password: { type: DataTypes.STRING, allowNull: false, defaultValue: '' },
  role: { type: DataTypes.ENUM('student', 'teacher', 'parent'), allowNull: false },
  grade: { type: DataTypes.STRING, allowNull: true },
  learningPreference: { type: DataTypes.STRING, defaultValue: 'visual' },
  linkedStudentEmail: { type: DataTypes.STRING, allowNull: true },
  fontSize: { type: DataTypes.INTEGER, defaultValue: 16 },
  highContrast: { type: DataTypes.BOOLEAN, defaultValue: false },
  dyslexiaFont: { type: DataTypes.BOOLEAN, defaultValue: false },
  speechRate: { type: DataTypes.FLOAT, defaultValue: 0.9 }
});