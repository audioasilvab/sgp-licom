import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  createStaffUser,
  listUsers,
  setUserActive,
  updateProfile,
} from '../services/users.service.js';
import { parseId } from '../utils/params.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const createUserSchema = z.object({
  role: z.enum(['coordinador', 'tutor_academico', 'tutor_empresarial']),
  email: z.string().trim().email('Correo electrónico inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(72),
  fullName: z.string().trim().min(3, 'El nombre completo es obligatorio'),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  department: z.string().trim().max(120).optional().or(z.literal('')),
  position: z.string().trim().max(120).optional().or(z.literal('')),
  companyId: z.coerce.number().int().positive().optional(),
});

const activeSchema = z.object({ active: z.boolean() });

const profileSchema = z.object({
  fullName: z.string().trim().min(3).max(120).optional(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  ci: z.string().trim().max(20).optional().or(z.literal('')),
  career: z.string().trim().max(120).optional().or(z.literal('')),
  semester: z.coerce.number().int().min(1).max(20).nullable().optional(),
  creditsApproved: z.coerce.number().int().min(0).max(400).nullable().optional(),
  companyName: z.string().trim().min(2).max(160).optional(),
  rif: z.string().trim().max(30).optional().or(z.literal('')),
  sector: z.string().trim().max(120).optional().or(z.literal('')),
  address: z.string().trim().max(250).optional().or(z.literal('')),
  contactName: z.string().trim().max(120).optional().or(z.literal('')),
  contactPhone: z.string().trim().max(30).optional().or(z.literal('')),
  website: z.string().trim().max(150).optional().or(z.literal('')),
  department: z.string().trim().max(120).optional().or(z.literal('')),
  position: z.string().trim().max(120).optional().or(z.literal('')),
});

router.get('/', requireRole('coordinador'), (req, res) => {
  const users = listUsers({
    role: req.query.role,
    active: req.query.active,
    search: req.query.q || req.query.search,
  });
  res.json({ data: users });
});

router.post('/', requireRole('coordinador'), validate(createUserSchema), (req, res) => {
  const user = createStaffUser(req.body, req.user.id);
  res.status(201).json({ data: user, message: 'Usuario creado correctamente' });
});

router.patch('/:id/active', requireRole('coordinador'), validate(activeSchema), (req, res) => {
  const id = parseId(req.params.id, 'usuario');
  const user = setUserActive(id, req.body.active, req.user.id, req.user.id);
  res.json({ data: user, message: req.body.active ? 'Usuario activado' : 'Usuario desactivado' });
});

router.get('/profile', (req, res) => {
  res.json({ data: req.user });
});

router.put('/profile', validate(profileSchema), (req, res) => {
  const user = updateProfile(req.user, req.body);
  res.json({ data: user, message: 'Perfil actualizado correctamente' });
});

export default router;