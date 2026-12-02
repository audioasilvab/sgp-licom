import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'clave-de-desarrollo-cambiar-en-produccion';

if (nodeEnv === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET es obligatorio en producción');
}

export const config = {
  rootDir,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT || 3000),
  databaseFile: process.env.DB_FILE
    ? path.resolve(process.env.DB_FILE)
    : path.join(rootDir, 'data', 'pasantias.db'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cookieName: 'pasantias_token',
  cookieMaxAgeMs: 8 * 60 * 60 * 1000,
  minHours: Number(process.env.MIN_HOURS || 240),
  maxWeeklyHours: Number(process.env.MAX_WEEKLY_HOURS || 40),
  seedDemo: process.env.SEED_DEMO !== 'false',
  publicDir: path.join(rootDir, 'public'),
};