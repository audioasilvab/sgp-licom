import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  createBusinessTutor,
  getCompany,
  listBusinessTutors,
  listCompanies,
  setBusinessTutorActive,
  verifyCompany,
} from '../services/users.service.js';
import { forbidden } from '../utils/errors.js';
import { parseId } from '../utils/params.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const verifySchema = z.object({ verified: z.boolean() });

const businessTutorSchema = z.object({
  fullName: z.string().trim().min(3, 'El nombre completo es obligatorio'),
  email: z.string().trim().email('Correo electrónico inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres').max(72),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  position: z.string().trim().max(120).optional().or(z.literal('')),
});

router.get('/', (req, res) => {
  const companies = listCompanies({
    search: req.query.q || req.query.search,
    verified: req.query.verified,
  });
  const visible =
    req.user.role === 'coordinador'
      ? companies
      : companies.filter((company) => company.verified);
  res.json({ data: visible });
});

router.get('/me', requireRole('empresa'), (req, res) => {
  const company = getCompany(req.user.company.id);
  const tutors = listBusinessTutors(company.id);
  res.json({ data: { ...company, tutors } });
});

router.post('/me/tutors', requireRole('empresa'), validate(businessTutorSchema), (req, res) => {
  const tutor = createBusinessTutor(req.user.company.id, req.body, req.user.id);
  res.status(201).json({ data: tutor, message: 'Tutor empresarial creado correctamente' });
});

router.patch(
  '/me/tutors/:id/active',
  requireRole('empresa'),
  validate(z.object({ active: z.boolean() })),
  (req, res) => {
    const tutorId = parseId(req.params.id, 'tutor');
    const tutor = setBusinessTutorActive(
      tutorId,
      req.user.company.id,
      req.body.active,
      req.user.id,
    );
    res.json({ data: tutor, message: req.body.active ? 'Tutor activado' : 'Tutor desactivado' });
  },
);

router.get('/:id/tutors', (req, res) => {
  const companyId = parseId(req.params.id, 'empresa');
  if (req.user.role === 'empresa' && req.user.company.id !== companyId) {
    throw forbidden('Solo puedes consultar los tutores de tu empresa');
  }
  if (!['coordinador', 'empresa'].includes(req.user.role)) {
    throw forbidden();
  }
  res.json({ data: listBusinessTutors(companyId) });
});

router.patch('/:id/verify', requireRole('coordinador'), validate(verifySchema), (req, res) => {
  const companyId = parseId(req.params.id, 'empresa');
  const company = verifyCompany(companyId, req.body.verified, req.user.id);
  res.json({
    data: company,
    message: req.body.verified
      ? 'Empresa verificada correctamente'
      : 'Verificación de empresa retirada',
  });
});

export default router;