import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requireRole } from '../middleware/auth.js';
import { createApplication } from '../services/applications.service.js';
import {
  closeOffer,
  createOffer,
  getOfferDetail,
  listOffers,
  updateOffer,
  validateOffer,
} from '../services/offers.service.js';
import { parseId } from '../utils/params.js';
import { validate } from '../utils/validate.js';

const router = Router();
router.use(authenticate);

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato AAAA-MM-DD')
  .optional()
  .or(z.literal(''));

const offerSchema = z.object({
  title: z.string().trim().min(5, 'El título debe tener al menos 5 caracteres').max(150),
  description: z.string().trim().min(20, 'La descripción debe tener al menos 20 caracteres').max(4000),
  requirements: z.string().trim().max(3000).optional().or(z.literal('')),
  area: z.string().trim().max(100).optional().or(z.literal('')),
  modality: z.enum(['presencial', 'remoto', 'hibrido']),
  slots: z.coerce.number().int().min(1).max(50),
  weeklyHours: z.coerce.number().int().min(1).max(40),
  totalHours: z.coerce.number().int().min(1).max(2000),
  startDate: dateField,
  endDate: dateField,
});

const updateOfferSchema = offerSchema.partial();

const validateOfferSchema = z.object({
  decision: z.enum(['publicar', 'rechazar']),
  reason: z.string().trim().max(1000).optional(),
});

const applySchema = z.object({
  coverLetter: z
    .string()
    .trim()
    .min(30, 'La carta de postulación debe tener al menos 30 caracteres')
    .max(4000),
});

router.get('/', (req, res) => {
  const offers = listOffers(req.user, {
    status: req.query.status,
    area: req.query.area,
    modality: req.query.modality,
    search: req.query.q || req.query.search,
    companyId: req.query.companyId ? parseId(req.query.companyId, 'empresa') : null,
  });
  res.json({ data: offers });
});

router.get('/:id', (req, res) => {
  const offer = getOfferDetail(req.user, parseId(req.params.id, 'oferta'));
  res.json({ data: offer });
});

router.post('/', requireRole('empresa'), validate(offerSchema), (req, res) => {
  const offer = createOffer(req.user, req.body);
  res.status(201).json({
    data: offer,
    message: 'Oferta registrada. La coordinación debe validarla antes de su publicación.',
  });
});

router.put('/:id', requireRole('empresa', 'coordinador'), validate(updateOfferSchema), (req, res) => {
  const offer = updateOffer(req.user, parseId(req.params.id, 'oferta'), req.body);
  res.json({ data: offer, message: 'Oferta actualizada correctamente' });
});

router.patch('/:id/validate', requireRole('coordinador'), validate(validateOfferSchema), (req, res) => {
  const offer = validateOffer(
    req.user,
    parseId(req.params.id, 'oferta'),
    req.body.decision,
    req.body.reason,
  );
  res.json({
    data: offer,
    message: req.body.decision === 'publicar' ? 'Oferta publicada' : 'Oferta rechazada',
  });
});

router.patch(
  '/:id/close',
  requireRole('empresa', 'coordinador'),
  validate(z.object({ reason: z.string().trim().max(500).optional() })),
  (req, res) => {
    const offer = closeOffer(req.user, parseId(req.params.id, 'oferta'), req.body.reason);
    res.json({ data: offer, message: 'Oferta cerrada' });
  },
);

router.post('/:id/applications', requireRole('estudiante'), validate(applySchema), (req, res) => {
  const application = createApplication(req.user, parseId(req.params.id, 'oferta'), req.body);
  res.status(201).json({ data: application, message: 'Postulación enviada correctamente' });
});

export default router;