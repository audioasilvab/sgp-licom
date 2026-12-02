import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { config } from '../config.js';
import {
  createCompanyAccount,
  createStudentAccount,
  getAuthRecord,
  getUserById,
} from '../services/users.service.js';
import { comparePassword, signToken } from '../utils/security.js';
import { unauthorized } from '../utils/errors.js';
import { validate } from '../utils/validate.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { message: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' } },
});

const loginSchema = z.object({
  email: z.string().trim().email('Correo electrónico inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

const passwordSchema = z
  .string()
  .min(8, 'La contraseña debe tener al menos 8 caracteres')
  .max(72, 'La contraseña es demasiado larga');

const registerSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('estudiante'),
    email: z.string().trim().email('Correo electrónico inválido'),
    password: passwordSchema,
    fullName: z.string().trim().min(3, 'El nombre completo es obligatorio'),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
    ci: z.string().trim().min(5, 'La cédula es obligatoria').max(20),
    career: z.string().trim().max(120).optional().or(z.literal('')),
    semester: z.coerce.number().int().min(1).max(20).optional(),
    creditsApproved: z.coerce.number().int().min(0).max(400).optional(),
  }),
  z.object({
    type: z.literal('empresa'),
    email: z.string().trim().email('Correo electrónico inválido'),
    password: passwordSchema,
    companyName: z.string().trim().min(2, 'El nombre de la empresa es obligatorio'),
    rif: z.string().trim().max(30).optional().or(z.literal('')),
    sector: z.string().trim().max(120).optional().or(z.literal('')),
    address: z.string().trim().max(250).optional().or(z.literal('')),
    contactName: z.string().trim().min(3, 'El nombre del contacto es obligatorio'),
    contactPhone: z.string().trim().max(30).optional().or(z.literal('')),
    phone: z.string().trim().max(30).optional().or(z.literal('')),
    website: z.string().trim().max(150).optional().or(z.literal('')),
  }),
]);

function setSessionCookie(res, user) {
  const token = signToken(user);
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    maxAge: config.cookieMaxAgeMs,
    path: '/',
  });
}

router.post('/login', authLimiter, validate(loginSchema), (req, res) => {
  const { email, password } = req.body;
  const record = getAuthRecord(email.toLowerCase().trim());
  if (!record || !comparePassword(password, record.passwordHash)) {
    throw unauthorized('Correo o contraseña incorrectos');
  }
  if (!record.active) throw unauthorized('La cuenta se encuentra desactivada');
  const user = getUserById(record.id);
  setSessionCookie(res, user);
  res.json({ data: user });
});

router.post('/register', authLimiter, validate(registerSchema), (req, res) => {
  const input = req.body;
  const user =
    input.type === 'estudiante' ? createStudentAccount(input) : createCompanyAccount(input);
  setSessionCookie(res, user);
  res.status(201).json({ data: user, message: 'Registro exitoso' });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(config.cookieName, { path: '/' });
  res.json({ data: null, message: 'Sesión cerrada' });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ data: req.user });
});

export default router;