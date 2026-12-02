import { db } from '../db/index.js';
import { listApplications } from './applications.service.js';
import { listInternships } from './internships.service.js';
import { listOffers } from './offers.service.js';

function count(sql, params = []) {
  const row = db.prepare(sql).get(...params);
  return Number(Object.values(row)[0] || 0);
}

function buildDashboardForCoordinator() {
  const stats = {
    users: count('SELECT COUNT(*) FROM users WHERE active = 1'),
    students: count("SELECT COUNT(*) FROM users WHERE role = 'estudiante' AND active = 1"),
    companies: count('SELECT COUNT(*) FROM companies'),
    pendingCompanies: count('SELECT COUNT(*) FROM companies WHERE verified = 0'),
    offers: count('SELECT COUNT(*) FROM offers'),
    pendingOffers: count("SELECT COUNT(*) FROM offers WHERE status = 'pendiente'"),
    publishedOffers: count("SELECT COUNT(*) FROM offers WHERE status = 'publicada'"),
    applications: count('SELECT COUNT(*) FROM applications'),
    activeApplications: count(
      "SELECT COUNT(*) FROM applications WHERE status IN ('postulada','en_revision','preseleccionada','aceptada')",
    ),
    activeInternships: count("SELECT COUNT(*) FROM internships WHERE status = 'en_curso'"),
    finishedInternships: count("SELECT COUNT(*) FROM internships WHERE status = 'finalizada'"),
    validatedHours: Number(
      db.prepare('SELECT COALESCE(SUM(validated_hours),0) AS total FROM internships').get().total,
    ),
    pendingHourLogs: count("SELECT COUNT(*) FROM hour_logs WHERE status = 'pendiente'"),
  };
  const pendingOffers = db
    .prepare(
      `SELECT o.id, o.title, o.total_hours AS totalHours, o.created_at AS createdAt,
              c.name AS companyName
       FROM offers o JOIN companies c ON c.id = o.company_id
       WHERE o.status = 'pendiente' ORDER BY o.created_at ASC LIMIT 5`,
    )
    .all();
  const recentApplications = listApplications({ role: 'coordinador' }).slice(0, 5);
  const activeInternships = listInternships({ role: 'coordinador' }, { status: 'en_curso' }).slice(0, 5);
  return { role: 'coordinador', stats, pendingOffers, recentApplications, activeInternships };
}

function buildDashboardForCompany(user) {
  const companyId = user.company.id;
  const stats = {
    offers: count('SELECT COUNT(*) FROM offers WHERE company_id = ?', [companyId]),
    publishedOffers: count(
      "SELECT COUNT(*) FROM offers WHERE company_id = ? AND status = 'publicada'",
      [companyId],
    ),
    pendingOffers: count(
      "SELECT COUNT(*) FROM offers WHERE company_id = ? AND status = 'pendiente'",
      [companyId],
    ),
    applications: count(
      'SELECT COUNT(*) FROM applications a JOIN offers o ON o.id = a.offer_id WHERE o.company_id = ?',
      [companyId],
    ),
    pendingApplications: count(
      `SELECT COUNT(*) FROM applications a JOIN offers o ON o.id = a.offer_id
       WHERE o.company_id = ? AND a.status IN ('postulada','en_revision')`,
      [companyId],
    ),
    activeInternships: count(
      "SELECT COUNT(*) FROM internships WHERE company_id = ? AND status = 'en_curso'",
      [companyId],
    ),
    finishedInternships: count(
      "SELECT COUNT(*) FROM internships WHERE company_id = ? AND status = 'finalizada'",
      [companyId],
    ),
    validatedHours: Number(
      db
        .prepare('SELECT COALESCE(SUM(validated_hours),0) AS total FROM internships WHERE company_id = ?')
        .get(companyId).total,
    ),
    businessTutors: count('SELECT COUNT(*) FROM business_tutors WHERE company_id = ?', [companyId]),
  };
  const pendingApplications = listApplications(user).filter((application) =>
    ['postulada', 'en_revision', 'preseleccionada'].includes(application.status),
  ).slice(0, 8);
  const activeInternships = listInternships(user, { status: 'en_curso' }).slice(0, 6);
  return { role: 'empresa', stats, pendingApplications, activeInternships };
}

function buildDashboardForStudent(user) {
  const studentId = user.student.id;
  const internship = db
    .prepare(
      `SELECT i.id, i.status, i.total_hours AS totalHours, i.validated_hours AS validatedHours,
              i.start_date AS startDate, i.end_date AS endDate, o.title AS offerTitle,
              c.name AS companyName
       FROM internships i JOIN offers o ON o.id = i.offer_id
       JOIN companies c ON c.id = i.company_id
       WHERE i.student_id = ? ORDER BY i.id DESC LIMIT 1`,
    )
    .get(studentId);
  const stats = {
    publishedOffers: count("SELECT COUNT(*) FROM offers WHERE status = 'publicada'"),
    myApplications: count('SELECT COUNT(*) FROM applications WHERE student_id = ?', [studentId]),
    activeApplications: count(
      `SELECT COUNT(*) FROM applications WHERE student_id = ?
       AND status IN ('postulada','en_revision','preseleccionada','aceptada')`,
      [studentId],
    ),
    activeInternship: internship && internship.status === 'en_curso' ? 1 : 0,
    validatedHours: internship ? Number(internship.validatedHours) : 0,
    pendingHourLogs: count(
      "SELECT COUNT(*) FROM hour_logs WHERE student_id = ? AND status = 'pendiente'",
      [studentId],
    ),
  };
  const offers = listOffers(user).slice(0, 4);
  const applications = listApplications(user).slice(0, 5);
  return { role: 'estudiante', stats, internship: internship || null, offers, applications };
}

function buildDashboardForAcademicTutor(user) {
  const tutorId = user.academicTutor.id;
  const stats = {
    activeInternships: count(
      "SELECT COUNT(*) FROM internships WHERE academic_tutor_id = ? AND status = 'en_curso'",
      [tutorId],
    ),
    finishedInternships: count(
      "SELECT COUNT(*) FROM internships WHERE academic_tutor_id = ? AND status = 'finalizada'",
      [tutorId],
    ),
    students: count(
      'SELECT COUNT(DISTINCT student_id) FROM internships WHERE academic_tutor_id = ?',
      [tutorId],
    ),
    pendingEvaluations: count(
      `SELECT COUNT(*) FROM internships i WHERE i.academic_tutor_id = ? AND i.status = 'en_curso'
       AND NOT EXISTS (SELECT 1 FROM evaluations e WHERE e.internship_id = i.id AND e.evaluator_role = 'tutor_academico')`,
      [tutorId],
    ),
  };
  const internships = listInternships(user).slice(0, 10);
  return { role: 'tutor_academico', stats, internships };
}

function buildDashboardForBusinessTutor(user) {
  const tutorId = user.businessTutor.id;
  const stats = {
    activeInternships: count(
      "SELECT COUNT(*) FROM internships WHERE business_tutor_id = ? AND status = 'en_curso'",
      [tutorId],
    ),
    finishedInternships: count(
      "SELECT COUNT(*) FROM internships WHERE business_tutor_id = ? AND status = 'finalizada'",
      [tutorId],
    ),
    pendingHourLogs: count(
      `SELECT COUNT(*) FROM hour_logs hl JOIN internships i ON i.id = hl.internship_id
       WHERE i.business_tutor_id = ? AND hl.status = 'pendiente'`,
      [tutorId],
    ),
    pendingEvaluations: count(
      `SELECT COUNT(*) FROM internships i WHERE i.business_tutor_id = ? AND i.status = 'en_curso'
       AND NOT EXISTS (SELECT 1 FROM evaluations e WHERE e.internship_id = i.id AND e.evaluator_role = 'tutor_empresarial')`,
      [tutorId],
    ),
    validatedHours: Number(
      db
        .prepare(
          `SELECT COALESCE(SUM(hl.hours),0) AS total FROM hour_logs hl
           JOIN internships i ON i.id = hl.internship_id
           WHERE i.business_tutor_id = ? AND hl.status = 'validada'`,
        )
        .get(tutorId).total,
    ),
  };
  const internships = listInternships(user).slice(0, 10);
  return { role: 'tutor_empresarial', stats, internships };
}

export function getDashboard(user) {
  switch (user.role) {
    case 'coordinador':
      return buildDashboardForCoordinator();
    case 'empresa':
      return buildDashboardForCompany(user);
    case 'estudiante':
      return buildDashboardForStudent(user);
    case 'tutor_academico':
      return buildDashboardForAcademicTutor(user);
    case 'tutor_empresarial':
      return buildDashboardForBusinessTutor(user);
    default:
      return { role: user.role, stats: {} };
  }
}

export function getOffersReport(user) {
  const scopeCompany = user.role === 'empresa' ? user.company.id : null;
  const where = scopeCompany ? 'WHERE o.company_id = ?' : '';
  const params = scopeCompany ? [scopeCompany] : [];

  const summaryRow = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(o.status = 'publicada'),0) AS published,
              COALESCE(SUM(o.status = 'pendiente'),0) AS pending,
              COALESCE(SUM(o.status = 'rechazada'),0) AS rejected,
              COALESCE(SUM(o.status = 'cerrada'),0) AS closed,
              COALESCE(SUM(o.total_hours),0) AS totalHours,
              COALESCE(SUM((SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id)),0) AS applications,
              COALESCE(SUM((SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id AND a.status = 'aceptada')),0) AS accepted
       FROM offers o ${where}`,
    )
    .get(...params);

  const byArea = db
    .prepare(
      `SELECT COALESCE(o.area, 'Sin área') AS area, COUNT(*) AS count,
              COALESCE(SUM(o.status = 'publicada'),0) AS published
       FROM offers o ${where}
       GROUP BY COALESCE(o.area, 'Sin área') ORDER BY count DESC`,
    )
    .all(...params);

  const byStatus = db
    .prepare(`SELECT o.status, COUNT(*) AS count FROM offers o ${where} GROUP BY o.status`)
    .all(...params);

  const byCompany = scopeCompany
    ? []
    : db
        .prepare(
          `SELECT c.name AS company, COUNT(o.id) AS offers,
                  COALESCE(SUM((SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id)),0) AS applications,
                  COALESCE(SUM((SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id AND a.status = 'aceptada')),0) AS accepted
           FROM companies c
           LEFT JOIN offers o ON o.company_id = c.id
           GROUP BY c.id ORDER BY offers DESC, applications DESC LIMIT 10`,
        )
        .all();

  const offers = db
    .prepare(
      `SELECT o.id, o.title, o.status, o.total_hours AS totalHours, o.created_at AS createdAt,
              c.name AS companyName,
              (SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id) AS applications,
              (SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id AND a.status = 'aceptada') AS accepted
       FROM offers o JOIN companies c ON c.id = o.company_id
       ${where}
       ORDER BY o.created_at DESC LIMIT 100`,
    )
    .all(...params);

  const applications = db
    .prepare(
      `SELECT a.status, COUNT(*) AS count
       FROM applications a JOIN offers o ON o.id = a.offer_id
       ${where} GROUP BY a.status`,
    )
    .all(...params);

  return { summary: summaryRow, byArea, byStatus, byCompany, offers, applications };
}

export function getInternshipsReport(user) {
  if (!['coordinador', 'empresa', 'tutor_academico', 'tutor_empresarial'].includes(user.role)) {
    return null;
  }
  const internships = listInternships(user);
  const byStatusMap = new Map();
  const byCompanyMap = new Map();
  let validatedHours = 0;
  let totalHours = 0;
  let scoreSum = 0;
  let scoreCount = 0;

  for (const internship of internships) {
    byStatusMap.set(internship.status, (byStatusMap.get(internship.status) || 0) + 1);
    const company = byCompanyMap.get(internship.companyName) || {
      company: internship.companyName,
      internships: 0,
      finished: 0,
      students: new Set(),
    };
    company.internships += 1;
    if (internship.status === 'finalizada') company.finished += 1;
    company.students.add(internship.studentId);
    byCompanyMap.set(internship.companyName, company);

    validatedHours += Number(internship.validatedHours);
    totalHours += Number(internship.totalHours);
    if (internship.averageScore !== null) {
      scoreSum += Number(internship.averageScore);
      scoreCount += 1;
    }
  }

  const finished = internships.filter((internship) => internship.status === 'finalizada').length;
  const summary = {
    total: internships.length,
    active: internships.filter((internship) => internship.status === 'en_curso').length,
    finished,
    cancelled: internships.filter((internship) => internship.status === 'cancelada').length,
    students: new Set(internships.map((internship) => internship.studentId)).size,
    companies: new Set(internships.map((internship) => internship.companyId)).size,
    validatedHours,
    totalHours,
    completionRate: totalHours > 0 ? Number(((validatedHours / totalHours) * 100).toFixed(1)) : 0,
    averageScore: scoreCount ? Number((scoreSum / scoreCount).toFixed(2)) : null,
  };

  const byStatus = [...byStatusMap.entries()].map(([status, count]) => ({ status, count }));
  const byCompany = [...byCompanyMap.values()]
    .map((company) => ({ ...company, students: company.students.size }))
    .sort((a, b) => b.internships - a.internships);

  return { summary, byStatus, byCompany, internships };
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

export function internshipsToCsv(report) {
  const headers = [
    'ID',
    'Estudiante',
    'Cédula',
    'Carrera',
    'Oferta',
    'Empresa',
    'Tutor académico',
    'Tutor empresarial',
    'Estado',
    'Horas validadas',
    'Horas totales',
    'Avance %',
    'Promedio',
    'Inicio',
    'Culminación',
  ];
  const lines = [headers.map(csvEscape).join(',')];
  for (const internship of report.internships) {
    lines.push(
      [
        internship.id,
        internship.studentName,
        internship.ci,
        internship.career,
        internship.offerTitle,
        internship.companyName,
        internship.academicTutorName,
        internship.businessTutorName,
        internship.status,
        internship.validatedHours,
        internship.totalHours,
        internship.progress,
        internship.averageScore ?? '',
        internship.startDate,
        internship.endDate,
      ]
        .map(csvEscape)
        .join(','),
    );
  }
  return lines.join('\r\n');
}