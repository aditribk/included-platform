import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Lesson = sequelize.define('Lesson', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  subject: {
    type: DataTypes.STRING,
    allowNull: false
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  pdfSummary: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  visualUrl: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  audioUrl: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  interactiveQuiz: {
    type: DataTypes.JSONB,
    defaultValue: []
  },
  targetType: {
    type: DataTypes.STRING,
    defaultValue: 'all'
  },
  targetGrade: {
    type: DataTypes.STRING,
    allowNull: true
  },
  assignedStudentIds: {
    type: DataTypes.JSONB,
    defaultValue: []
  }
});