import { sequelize } from '../config/database.js';
import { User } from './User.js';
import { Lesson } from './Lesson.js';
import { Progress } from './Progress.js';

User.hasMany(Progress, { foreignKey: 'studentId' });
Lesson.hasMany(Progress, { foreignKey: 'lessonId' });
Progress.belongsTo(User, { foreignKey: 'studentId' });
Progress.belongsTo(Lesson, { foreignKey: 'lessonId' });

export { sequelize, User, Lesson, Progress };