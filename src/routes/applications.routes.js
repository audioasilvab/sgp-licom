import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  approveApplication,
  decideApplication,
  getApplicationDetail,
  listApplications,
  withdrawApplication,
} from '../services/applications.service.js';
import { parseId } from '../utils/params.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD')
  .optional()
  .or(z.literal(''));

const decisionSchema = z.object({
  status: z.enum(['en_revision', 'preseleccionada', 'rechazada']),
  notes: z.string().trim().max(1000).optional(),
});

const approveSchema = z.object({
  academicTutorId: z.coerce.number().int().positive('Selecciona un tutor académico'),
  businessTutorId: z.coerce.number().int().positive('Selecciona un tutor empresarial'),
  startDate: dateField,
  endDate: dateField,
});

router.get('/', (req, res) => {
  const applications = listApplications(req.user, {
    status: req.query.status,
    offerId: req.query.offerId ? parseId(req.query.offerId, 'oferta') : null,
    search: req.query.q || req.query.search,
  });
  res.json({ data: applications });
});

router.get('/:id', (req, res) => {
  const application = getApplicationDetail(req.user, parseId(req.params.id, 'postulación'));
  res.json({ data: application });
});

router.patch(
  '/:id/decision',
  requireRole('empresa', 'coordinador'),
  validate(decisionSchema),
  (req, res) => {
    const application = decideApplication(req.user, parseId(req.params.id, 'postulación'), req.body);
    res.json({ data: application, message: 'Postulación actualizada' });
  },
);

router.patch('/:id/withdraw', requireRole('estudiante'), (req, res) => {
  const application = withdrawApplication(req.user, parseId(req.params.id, 'postulación'));
  res.json({ data: application, message: 'Postulación retirada' });
});

router.post(
  '/:id/approve',
  requireRole('coordinador'),
  validate(approveSchema),
  (req, res) => {
    const internship = approveApplication(req.user, parseId(req.params.id, 'postulación'), req.body);
    res.status(201).json({
      data: internship,
      message: 'Pasantía formalizada con doble validación y tutores asignados',
    });
  },
);

export default router;