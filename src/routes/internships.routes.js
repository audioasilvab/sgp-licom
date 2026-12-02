import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  addHours,
  cancelInternship,
  finalizeInternship,
  getInternshipDetail,
  getInternshipForUser,
  listInternships,
  reassignTutors,
  reviewHourLog,
  saveEvaluation,
} from '../services/internships.service.js';
import { unprocessable } from '../utils/errors.js';
import { parseId } from '../utils/params.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD');

const hoursSchema = z.object({
  logDate: dateField,
  hours: z.coerce.number().positive('Las horas deben ser mayores a cero').max(12, 'Máximo 12 horas por registro'),
  description: z.string().trim().min(5, 'Describe la actividad realizada').max(500),
});

const reviewHourSchema = z.object({
  status: z.enum(['validada', 'rechazada']),
  notes: z.string().trim().max(500).optional(),
});

const evaluationSchema = z.object({
  score: z.coerce.number().min(0, 'La nota mínima es 0').max(20, 'La nota máxima es 20'),
  comments: z.string().trim().min(10, 'Los comentarios deben tener al menos 10 caracteres').max(2000),
});

const cancelSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
});

const reassignSchema = z.object({
  academicTutorId: z.coerce.number().int().positive(),
  businessTutorId: z.coerce.number().int().positive(),
});

router.get('/', (req, res) => {
  const internships = listInternships(req.user, {
    status: req.query.status,
    search: req.query.q || req.query.search,
  });
  res.json({ data: internships });
});

router.get('/:id', (req, res) => {
  const internship = getInternshipDetail(req.user, parseId(req.params.id, 'pasantía'));
  res.json({ data: internship });
});

router.get('/:id/certificate', (req, res) => {
  const internship = getInternshipForUser(req.user, parseId(req.params.id, 'pasantía'));
  if (internship.status !== 'finalizada' || !internship.certificate) {
    throw unprocessable('La constancia solo está disponible al finalizar la pasantía');
  }
  res.json({ data: { html: internship.certificate } });
});

router.post('/:id/hours', requireRole('estudiante'), validate(hoursSchema), (req, res) => {
  const log = addHours(req.user, parseId(req.params.id, 'pasantía'), req.body);
  res.status(201).json({ data: log, message: 'Horas registradas. Pendientes de validación.' });
});

router.patch(
  '/:id/hours/:logId',
  requireRole('tutor_empresarial', 'coordinador'),
  validate(reviewHourSchema),
  (req, res) => {
    const result = reviewHourLog(
      req.user,
      parseId(req.params.id, 'pasantía'),
      parseId(req.params.logId, 'registro'),
      req.body,
    );
    res.json({
      data: result,
      message: req.body.status === 'validada' ? 'Horas validadas' : 'Registro rechazado',
    });
  },
);

router.post(
  '/:id/evaluations',
  requireRole('tutor_academico', 'tutor_empresarial'),
  validate(evaluationSchema),
  (req, res) => {
    const evaluations = saveEvaluation(req.user, parseId(req.params.id, 'pasantía'), req.body);
    res.status(201).json({ data: evaluations, message: 'Evaluación registrada' });
  },
);

router.patch('/:id/finalize', requireRole('coordinador'), (req, res) => {
  const internship = finalizeInternship(req.user, parseId(req.params.id, 'pasantía'));
  res.json({ data: internship, message: 'Pasantía finalizada y constancia emitida' });
});

router.patch('/:id/cancel', requireRole('coordinador'), validate(cancelSchema), (req, res) => {
  const internship = cancelInternship(
    req.user,
    parseId(req.params.id, 'pasantía'),
    req.body.reason,
  );
  res.json({ data: internship, message: 'Pasantía cancelada' });
});

router.patch(
  '/:id/tutors',
  requireRole('coordinador'),
  validate(reassignSchema),
  (req, res) => {
    const internship = reassignTutors(req.user, parseId(req.params.id, 'pasantía'), req.body);
    res.json({ data: internship, message: 'Tutores reasignados correctamente' });
  },
);

export default router;