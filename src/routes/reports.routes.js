import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  getDashboard,
  getInternshipsReport,
  getOffersReport,
  internshipsToCsv,
} from '../services/reports.service.js';

const router = Router();
router.use(authenticate);

router.get('/dashboard', (req, res) => {
  res.json({ data: getDashboard(req.user) });
});

router.get('/offers', requireRole('coordinador', 'empresa'), (req, res) => {
  res.json({ data: getOffersReport(req.user) });
});

router.get(
  '/internships/export.csv',
  requireRole('coordinador', 'empresa', 'tutor_academico', 'tutor_empresarial'),
  (req, res) => {
    const report = getInternshipsReport(req.user);
    const csv = internshipsToCsv(report);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="pasantias-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    res.send(`\uFEFF${csv}`);
  },
);

router.get(
  '/internships',
  requireRole('coordinador', 'empresa', 'tutor_academico', 'tutor_empresarial'),
  (req, res) => {
    res.json({ data: getInternshipsReport(req.user) });
  },
);

export default router;