import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

export const Progress = sequelize.define('Progress', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  studentId: { type: DataTypes.UUID, allowNull: false },
  lessonId: { type: DataTypes.UUID, allowNull: false },
  status: {
    type: DataTypes.ENUM('not_started', 'in_progress', 'needs_practice', 'completed'),
    defaultValue: 'not_started'
  },
  score: { type: DataTypes.INTEGER, defaultValue: 0 },
  teacherNote: { type: DataTypes.TEXT, allowNull: true }
});