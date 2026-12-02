import { db, transaction } from '../db/index.js';
import { buildAcceptanceLetter, buildCertificate } from '../utils/documents.js';
import { forbidden, notFound, unprocessable } from '../utils/errors.js';
import { getEvents, logEvent } from '../utils/events.js';
import { todayIso } from '../utils/params.js';

const INTERNSHIP_SELECT = `
  SELECT i.id, i.application_id AS applicationId, i.offer_id AS offerId,
         i.student_id AS studentId, i.company_id AS companyId,
         i.academic_tutor_id AS academicTutorId, i.business_tutor_id AS businessTutorId,
         i.status, i.start_date AS startDate, i.end_date AS endDate,
         i.total_hours AS totalHours, i.validated_hours AS validatedHours,
         i.company_approved AS companyApproved, i.coordinator_approved AS coordinatorApproved,
         i.acceptance_letter AS acceptanceLetter, i.certificate,
         i.approved_at AS approvedAt, i.finalized_at AS finalizedAt, i.created_at AS createdAt,
         o.title AS offerTitle, o.modality, o.weekly_hours AS weeklyHours,
         c.name AS companyName, s.ci, s.career,
         su.full_name AS studentName, su.email AS studentEmail, su.phone AS studentPhone,
         atu.full_name AS academicTutorName, atu.email AS academicTutorEmail,
         btu.full_name AS businessTutorName, btu.email AS businessTutorEmail,
         (SELECT COUNT(*) FROM evaluations e WHERE e.internship_id = i.id) AS evaluationsCount,
         (SELECT ROUND(AVG(e.score), 2) FROM evaluations e WHERE e.internship_id = i.id) AS averageScore
  FROM internships i
  JOIN offers o ON o.id = i.offer_id
  JOIN companies c ON c.id = i.company_id
  JOIN students s ON s.id = i.student_id
  JOIN users su ON su.id = s.user_id
  LEFT JOIN academic_tutors at ON at.id = i.academic_tutor_id
  LEFT JOIN users atu ON atu.id = at.user_id
  LEFT JOIN business_tutors bt ON bt.id = i.business_tutor_id
  LEFT JOIN users btu ON btu.id = bt.user_id`;

function shape(row) {
  if (!row) return null;
  return {
    ...row,
    companyApproved: Boolean(row.companyApproved),
    coordinatorApproved: Boolean(row.coordinatorApproved),
    progress: row.totalHours > 0 ? Number(((row.validatedHours / row.totalHours) * 100).toFixed(1)) : 0,
  };
}

export function listInternships(user, filters = {}) {
  const conditions = [];
  const params = [];

  if (user.role === 'estudiante') {
    conditions.push('i.student_id = ?');
    params.push(user.student.id);
  } else if (user.role === 'empresa') {
    conditions.push('i.company_id = ?');
    params.push(user.company.id);
  } else if (user.role === 'tutor_academico') {
    conditions.push('i.academic_tutor_id = ?');
    params.push(user.academicTutor.id);
  } else if (user.role === 'tutor_empresarial') {
    conditions.push('i.business_tutor_id = ?');
    params.push(user.businessTutor.id);
  } else if (user.role !== 'coordinador') {
    return [];
  }

  if (filters.status) {
    conditions.push('i.status = ?');
    params.push(filters.status);
  }
  if (filters.search) {
    conditions.push('(su.full_name LIKE ? OR s.ci LIKE ? OR o.title LIKE ? OR c.name LIKE ?)');
    const term = `%${filters.search}%`;
    params.push(term, term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`${INTERNSHIP_SELECT} ${where} ORDER BY i.created_at DESC, i.id DESC LIMIT 300`)
    .all(...params)
    .map(shape);
}

export function getInternshipRecord(id) {
  return shape(db.prepare(`${INTERNSHIP_SELECT} WHERE i.id = ?`).get(id));
}

function assertVisibility(user, internship) {
  if (!internship) throw notFound('Pasantía no encontrada');
  if (user.role === 'coordinador') return;
  if (user.role === 'estudiante' && internship.studentId === user.student?.id) return;
  if (user.role === 'empresa' && internship.companyId === user.company?.id) return;
  if (user.role === 'tutor_academico' && internship.academicTutorId === user.academicTutor?.id) return;
  if (user.role === 'tutor_empresarial' && internship.businessTutorId === user.businessTutor?.id) return;
  throw forbidden('No tienes acceso a esta pasantía');
}

export function getInternshipForUser(user, id) {
  const internship = getInternshipRecord(id);
  assertVisibility(user, internship);
  return internship;
}

function recomputeValidatedHours(internshipId) {
  const row = db
    .prepare(
      "SELECT COALESCE(SUM(hours), 0) AS total FROM hour_logs WHERE internship_id = ? AND status = 'validada'",
    )
    .get(internshipId);
  const total = Number(row.total || 0);
  db.prepare('UPDATE internships SET validated_hours = ? WHERE id = ?').run(total, internshipId);
  return total;
}

export function getInternshipDetail(user, id) {
  const internship = getInternshipForUser(user, id);
  const hours = db
    .prepare(
      `SELECT hl.id, hl.log_date AS logDate, hl.hours, hl.description, hl.status,
              hl.notes, hl.validated_at AS validatedAt, hl.created_at AS createdAt,
              vu.full_name AS validatedByName
       FROM hour_logs hl
       LEFT JOIN users vu ON vu.id = hl.validated_by
       WHERE hl.internship_id = ?
       ORDER BY hl.log_date DESC, hl.id DESC`,
    )
    .all(id);
  const evaluations = db
    .prepare(
      `SELECT e.id, e.evaluator_role AS evaluatorRole, e.score, e.comments,
              e.created_at AS createdAt, u.full_name AS evaluatorName
       FROM evaluations e JOIN users u ON u.id = e.evaluator_id
       WHERE e.internship_id = ? ORDER BY e.evaluator_role`,
    )
    .all(id);
  const events = getEvents('pasantia', id);
  const evaluatedRoles = evaluations.map((evaluation) => evaluation.evaluatorRole);

  const canLogHours = user.role === 'estudiante' && internship.studentId === user.student?.id && internship.status === 'en_curso';
  const canValidateHours =
    (user.role === 'coordinador' ||
      (user.role === 'tutor_empresarial' &&
        internship.businessTutorId === user.businessTutor?.id)) &&
    internship.status === 'en_curso';
  const canEvaluate =
    internship.status === 'en_curso' &&
    ((user.role === 'tutor_academico' && internship.academicTutorId === user.academicTutor?.id) ||
      (user.role === 'tutor_empresarial' && internship.businessTutorId === user.businessTutor?.id));
  const canFinalize = user.role === 'coordinador' && internship.status === 'en_curso';
  const canCancel = user.role === 'coordinador' && ['pendiente_aprobacion', 'en_curso'].includes(internship.status);
  const canReassignTutors = user.role === 'coordinador' && internship.status === 'en_curso';

  return {
    ...internship,
    hours,
    evaluations,
    events,
    permissions: {
      canLogHours,
      canValidateHours,
      canEvaluate,
      canFinalize,
      canCancel,
      canReassignTutors,
      canPrintCertificate: internship.status === 'finalizada',
      pendingHourLogs: hours.filter((log) => log.status === 'pendiente').length,
      evaluatedRoles,
      missingEvaluations: ['tutor_academico', 'tutor_empresarial'].filter(
        (role) => !evaluatedRoles.includes(role),
      ),
    },
  };
}

export function addHours(user, internshipId, input) {
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  if (user.role !== 'estudiante' || internship.studentId !== user.student.id) {
    throw forbidden('Solo el estudiante asignado puede registrar horas');
  }
  if (internship.status !== 'en_curso') {
    throw unprocessable('Solo se pueden registrar horas en una pasantía en curso');
  }
  if (input.logDate > todayIso()) throw unprocessable('No puedes registrar horas en fechas futuras');
  if (input.logDate < internship.startDate) {
    throw unprocessable(`La fecha no puede ser anterior al inicio de la pasantía (${internship.startDate})`);
  }

  const registered = db
    .prepare(
      "SELECT COALESCE(SUM(hours), 0) AS total FROM hour_logs WHERE internship_id = ? AND status <> 'rechazada'",
    )
    .get(internshipId).total;
  if (Number(registered) + input.hours > internship.totalHours) {
    throw unprocessable(
      `El registro excede la carga horaria total de la pasantía (${internship.totalHours} horas)`,
    );
  }

  return transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO hour_logs (internship_id, student_id, log_date, hours, description)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(internshipId, internship.studentId, input.logDate, input.hours, input.description.trim());
    return db.prepare('SELECT * FROM hour_logs WHERE id = ?').get(Number(result.lastInsertRowid));
  });
}

export function reviewHourLog(user, internshipId, logId, input) {
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  const allowed =
    user.role === 'coordinador' ||
    (user.role === 'tutor_empresarial' && internship.businessTutorId === user.businessTutor?.id);
  if (!allowed) throw forbidden('Solo el tutor empresarial asignado puede validar horas');
  if (internship.status !== 'en_curso') {
    throw unprocessable('La pasantía no está en curso');
  }
  const log = db
    .prepare('SELECT * FROM hour_logs WHERE id = ? AND internship_id = ?')
    .get(logId, internshipId);
  if (!log) throw notFound('Registro de horas no encontrado');
  if (log.status !== 'pendiente') throw unprocessable('El registro ya fue revisado');

  return transaction(() => {
    db.prepare(
      `UPDATE hour_logs SET status = ?, validated_by = ?, validated_at = datetime('now'), notes = ?
       WHERE id = ?`,
    ).run(input.status, user.id, input.notes?.trim() || null, logId);
    const validatedHours = recomputeValidatedHours(internshipId);
    return {
      log: db.prepare('SELECT * FROM hour_logs WHERE id = ?').get(logId),
      validatedHours,
    };
  });
}

export function saveEvaluation(user, internshipId, input) {
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  if (internship.status !== 'en_curso') {
    throw unprocessable('Solo se puede evaluar una pasantía en curso');
  }
  let evaluatorRole;
  if (user.role === 'tutor_academico' && internship.academicTutorId === user.academicTutor?.id) {
    evaluatorRole = 'tutor_academico';
  } else if (
    user.role === 'tutor_empresarial' &&
    internship.businessTutorId === user.businessTutor?.id
  ) {
    evaluatorRole = 'tutor_empresarial';
  } else {
    throw forbidden('Solo los tutores asignados pueden evaluar esta pasantía');
  }

  return transaction(() => {
    db.prepare(
      `INSERT INTO evaluations (internship_id, evaluator_role, evaluator_id, score, comments)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(internship_id, evaluator_role) DO UPDATE SET
         score = excluded.score, comments = excluded.comments,
         evaluator_id = excluded.evaluator_id, created_at = datetime('now')`,
    ).run(internshipId, evaluatorRole, user.id, input.score, input.comments.trim());
    logEvent({
      entityType: 'pasantia',
      entityId: internshipId,
      toStatus: internship.status,
      note: `Evaluación registrada por el ${evaluatorRole === 'tutor_academico' ? 'tutor académico' : 'tutor empresarial'} (${input.score}/20)`,
      actorId: user.id,
    });
    return db
      .prepare(
        `SELECT e.id, e.evaluator_role AS evaluatorRole, e.score, e.comments,
                e.created_at AS createdAt, u.full_name AS evaluatorName
         FROM evaluations e JOIN users u ON u.id = e.evaluator_id
         WHERE e.internship_id = ? ORDER BY e.evaluator_role`,
      )
      .all(internshipId);
  });
}

export function finalizeInternship(user, internshipId) {
  if (user.role !== 'coordinador') throw forbidden('Solo la coordinación puede finalizar pasantías');
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  if (internship.status !== 'en_curso') throw unprocessable('La pasantía no está en curso');

  const evaluations = db
    .prepare('SELECT evaluator_role AS role, score FROM evaluations WHERE internship_id = ?')
    .all(internshipId);
  const academic = evaluations.find((evaluation) => evaluation.role === 'tutor_academico');
  const business = evaluations.find((evaluation) => evaluation.role === 'tutor_empresarial');
  const missing = [];
  if (!academic) missing.push('evaluación del tutor académico');
  if (!business) missing.push('evaluación del tutor empresarial');
  if (Number(internship.validatedHours) < internship.totalHours) {
    missing.push(
      `cumplimiento del 100% de las horas (${internship.validatedHours}/${internship.totalHours})`,
    );
  }
  if (missing.length) {
    throw unprocessable('No se puede finalizar la pasantía. Falta:', missing);
  }

  return transaction(() => {
    const certificate = buildCertificate({
      issueDate: todayIso(),
      coordinatorName: user.fullName,
      studentName: internship.studentName,
      ci: internship.ci,
      career: internship.career,
      companyName: internship.companyName,
      offerTitle: internship.offerTitle,
      modality: internship.modality,
      startDate: internship.startDate,
      endDate: internship.endDate,
      validatedHours: internship.validatedHours,
      totalHours: internship.totalHours,
      academicTutorName: internship.academicTutorName,
      businessTutorName: internship.businessTutorName,
      academicScore: academic.score,
      businessScore: business.score,
    });
    db.prepare(
      `UPDATE internships SET status = 'finalizada', finalized_at = datetime('now'), certificate = ?
       WHERE id = ?`,
    ).run(certificate, internshipId);
    logEvent({
      entityType: 'pasantia',
      entityId: internshipId,
      fromStatus: 'en_curso',
      toStatus: 'finalizada',
      note: `Pasantía finalizada. ${internship.validatedHours}/${internship.totalHours} horas cumplidas. Constancia emitida.`,
      actorId: user.id,
    });
    return getInternshipDetail(user, internshipId);
  });
}

export function cancelInternship(user, internshipId, reason) {
  if (user.role !== 'coordinador') throw forbidden('Solo la coordinación puede cancelar pasantías');
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  if (!['pendiente_aprobacion', 'en_curso'].includes(internship.status)) {
    throw unprocessable('Solo puede cancelarse una pasantía activa');
  }
  return transaction(() => {
    db.prepare("UPDATE internships SET status = 'cancelada' WHERE id = ?").run(internshipId);
    logEvent({
      entityType: 'pasantia',
      entityId: internshipId,
      fromStatus: internship.status,
      toStatus: 'cancelada',
      note: reason?.trim() || 'Pasantía cancelada por la coordinación',
      actorId: user.id,
    });
    return getInternshipDetail(user, internshipId);
  });
}

export function reassignTutors(user, internshipId, input) {
  if (user.role !== 'coordinador') throw forbidden('Solo la coordinación puede reasignar tutores');
  const internship = getInternshipRecord(internshipId);
  if (!internship) throw notFound('Pasantía no encontrada');
  if (internship.status !== 'en_curso') throw unprocessable('La pasantía no está en curso');

  const academicTutor = db
    .prepare(
      `SELECT at.id, u.full_name AS fullName, u.active FROM academic_tutors at
       JOIN users u ON u.id = at.user_id WHERE at.id = ?`,
    )
    .get(input.academicTutorId);
  if (!academicTutor || !academicTutor.active) throw unprocessable('Tutor académico no válido');

  const businessTutor = db
    .prepare(
      `SELECT bt.id, bt.company_id AS companyId, u.full_name AS fullName, u.active
       FROM business_tutors bt JOIN users u ON u.id = bt.user_id WHERE bt.id = ?`,
    )
    .get(input.businessTutorId);
  if (!businessTutor || !businessTutor.active) throw unprocessable('Tutor empresarial no válido');
  if (businessTutor.companyId !== internship.companyId) {
    throw unprocessable('El tutor empresarial debe pertenecer a la empresa de la pasantía');
  }

  return transaction(() => {
    const acceptanceLetter = buildAcceptanceLetter({
      issueDate: todayIso(),
      coordinatorName: user.fullName,
      studentName: internship.studentName,
      ci: internship.ci,
      companyName: internship.companyName,
      offerTitle: internship.offerTitle,
      startDate: internship.startDate,
      endDate: internship.endDate,
      totalHours: internship.totalHours,
      weeklyHours: internship.weeklyHours,
      academicTutorName: academicTutor.fullName,
      businessTutorName: businessTutor.fullName,
    });
    db.prepare(
      `UPDATE internships SET academic_tutor_id = ?, business_tutor_id = ?, acceptance_letter = ?
       WHERE id = ?`,
    ).run(academicTutor.id, businessTutor.id, acceptanceLetter, internshipId);
    logEvent({
      entityType: 'pasantia',
      entityId: internshipId,
      toStatus: internship.status,
      note: `Tutores reasignados: ${academicTutor.fullName} (académico) y ${businessTutor.fullName} (empresarial)`,
      actorId: user.id,
    });
    return getInternshipDetail(user, internshipId);
  });
}