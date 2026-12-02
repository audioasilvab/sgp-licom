import { db, transaction } from '../db/index.js';
import { buildAcceptanceLetter } from '../utils/documents.js';
import { conflict, forbidden, notFound, unprocessable } from '../utils/errors.js';
import { getEvents, logEvent } from '../utils/events.js';
import { todayIso } from '../utils/params.js';

const ACTIVE_APPLICATION_STATUSES = ['postulada', 'en_revision', 'preseleccionada', 'aceptada'];

const APPLICATION_SELECT = `
  SELECT a.id, a.offer_id AS offerId, a.student_id AS studentId, a.cover_letter AS coverLetter,
         a.status, a.decision_notes AS decisionNotes, a.business_tutor_id AS businessTutorId,
         a.decided_at AS decidedAt, a.created_at AS createdAt,
         o.title AS offerTitle, o.total_hours AS offerTotalHours, o.weekly_hours AS offerWeeklyHours,
         o.slots AS offerSlots, o.start_date AS offerStartDate, o.end_date AS offerEndDate,
         o.modality AS offerModality, o.status AS offerStatus,
         c.id AS companyId, c.name AS companyName,
         s.ci, s.career, su.full_name AS studentName, su.email AS studentEmail,
         i.id AS internshipId, i.status AS internshipStatus,
         btu.full_name AS businessTutorName
  FROM applications a
  JOIN offers o ON o.id = a.offer_id
  JOIN companies c ON c.id = o.company_id
  JOIN students s ON s.id = a.student_id
  JOIN users su ON su.id = s.user_id
  LEFT JOIN internships i ON i.application_id = a.id
  LEFT JOIN business_tutors bt ON bt.id = a.business_tutor_id
  LEFT JOIN users btu ON btu.id = bt.user_id`;

export function listApplications(user, filters = {}) {
  const conditions = [];
  const params = [];

  if (user.role === 'estudiante') {
    conditions.push('a.student_id = ?');
    params.push(user.student.id);
  } else if (user.role === 'empresa') {
    conditions.push('o.company_id = ?');
    params.push(user.company.id);
  } else if (user.role !== 'coordinador') {
    return [];
  }

  if (filters.status) {
    conditions.push('a.status = ?');
    params.push(filters.status);
  }
  if (filters.offerId) {
    conditions.push('a.offer_id = ?');
    params.push(filters.offerId);
  }
  if (filters.search) {
    conditions.push('(o.title LIKE ? OR su.full_name LIKE ? OR s.ci LIKE ?)');
    const term = `%${filters.search}%`;
    params.push(term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(`${APPLICATION_SELECT} ${where} ORDER BY a.created_at DESC, a.id DESC LIMIT 300`)
    .all(...params);
}

export function getApplicationRecord(id) {
  return db.prepare(`${APPLICATION_SELECT} WHERE a.id = ?`).get(id);
}

export function getApplicationForUser(user, id) {
  const application = getApplicationRecord(id);
  if (!application) throw notFound('Postulación no encontrada');
  if (user.role === 'coordinador') return application;
  if (user.role === 'estudiante' && application.studentId === user.student.id) return application;
  if (user.role === 'empresa' && application.companyId === user.company.id) return application;
  throw forbidden('No tienes acceso a esta postulación');
}

export function getApplicationDetail(user, id) {
  const application = getApplicationForUser(user, id);
  return { ...application, events: getEvents('postulacion', id) };
}

export function createApplication(user, offerId, input) {
  if (user.role !== 'estudiante') throw forbidden('Solo los estudiantes pueden postularse');
  const offer = db
    .prepare(
      `SELECT id, title, status, slots, end_date AS endDate, total_hours AS totalHours
       FROM offers WHERE id = ?`,
    )
    .get(offerId);
  if (!offer) throw notFound('Oferta no encontrada');
  if (offer.status !== 'publicada') throw unprocessable('La oferta no está disponible para postulaciones');
  if (offer.endDate && offer.endDate < todayIso()) {
    throw unprocessable('La oferta ya culminó su período de postulación');
  }
  if (
    db
      .prepare("SELECT COUNT(*) AS c FROM internships WHERE offer_id = ? AND status IN ('en_curso','finalizada')")
      .get(offerId).c >= offer.slots
  ) {
    throw unprocessable('La oferta ya no tiene vacantes disponibles');
  }
  if (db.prepare('SELECT id FROM applications WHERE offer_id = ? AND student_id = ?').get(offerId, user.student.id)) {
    throw conflict('Ya te postulaste a esta oferta');
  }

  const active = db
    .prepare(
      `SELECT a.id, o.title FROM applications a JOIN offers o ON o.id = a.offer_id
       WHERE a.student_id = ? AND a.status IN (${ACTIVE_APPLICATION_STATUSES.map(() => '?').join(',')})
       LIMIT 1`,
    )
    .get(user.student.id, ...ACTIVE_APPLICATION_STATUSES);
  if (active) {
    throw conflict(
      `No puedes tener más de una postulación activa. Tienes una postulación en curso para "${active.title}".`,
    );
  }
  if (
    db
      .prepare("SELECT id FROM internships WHERE student_id = ? AND status IN ('pendiente_aprobacion','en_curso')")
      .get(user.student.id)
  ) {
    throw conflict('Ya tienes una pasantía activa en ejecución');
  }

  return transaction(() => {
    const result = db
      .prepare('INSERT INTO applications (offer_id, student_id, cover_letter) VALUES (?, ?, ?)')
      .run(offerId, user.student.id, input.coverLetter.trim());
    const applicationId = Number(result.lastInsertRowid);
    logEvent({
      entityType: 'postulacion',
      entityId: applicationId,
      toStatus: 'postulada',
      note: `Postulación enviada a "${offer.title}"`,
      actorId: user.id,
    });
    return getApplicationRecord(applicationId);
  });
}

export function decideApplication(user, id, input) {
  const application = getApplicationRecord(id);
  if (!application) throw notFound('Postulación no encontrada');
  if (user.role === 'empresa' && application.companyId !== user.company.id) {
    throw forbidden('La postulación no pertenece a tu empresa');
  }
  if (!['empresa', 'coordinador'].includes(user.role)) throw forbidden();
  if (['aceptada', 'retirada'].includes(application.status)) {
    throw unprocessable('Esta postulación ya está cerrada y no puede modificarse');
  }
  if (application.status === 'rechazada' && user.role !== 'coordinador') {
    throw unprocessable('La postulación fue rechazada; solo la coordinación puede reabrirla');
  }

  const target = input.status;
  if (!['en_revision', 'preseleccionada', 'rechazada'].includes(target)) {
    throw unprocessable('Estado de postulación no válido');
  }

  return transaction(() => {
    db.prepare(
      `UPDATE applications SET status = ?, decision_notes = ?,
       decided_by = ?, decided_at = datetime('now') WHERE id = ?`,
    ).run(target, input.notes?.trim() || null, user.id, id);

    const labels = {
      en_revision: 'Postulación en revisión',
      preseleccionada: 'Candidato preseleccionado por la empresa',
      rechazada: 'Postulación rechazada',
    };
    logEvent({
      entityType: 'postulacion',
      entityId: id,
      fromStatus: application.status,
      toStatus: target,
      note: input.notes?.trim() || labels[target],
      actorId: user.id,
    });
    return getApplicationRecord(id);
  });
}

function addWeeks(dateIso, weeks) {
  const date = new Date(`${dateIso}T12:00:00`);
  date.setDate(date.getDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

export function approveApplication(user, id, input) {
  if (user.role !== 'coordinador') throw forbidden('Solo la coordinación puede aprobar pasantías');
  const application = db
    .prepare(
      `SELECT a.id, a.status, a.offer_id AS offerId, a.student_id AS studentId,
              o.title, o.total_hours AS totalHours, o.weekly_hours AS weeklyHours,
              o.start_date AS startDate, o.end_date AS endDate, o.slots,
              o.modality, o.company_id AS companyId, c.name AS companyName
       FROM applications a
       JOIN offers o ON o.id = a.offer_id
       JOIN companies c ON c.id = o.company_id
       WHERE a.id = ?`,
    )
    .get(id);
  if (!application) throw notFound('Postulación no encontrada');
  if (application.status !== 'preseleccionada') {
    throw unprocessable('La empresa debe preseleccionar al candidato antes de la aprobación');
  }
  if (db.prepare('SELECT id FROM internships WHERE application_id = ?').get(id)) {
    throw conflict('Esta postulación ya fue convertida en pasantía');
  }

  const capacity = db
    .prepare(
      "SELECT COUNT(*) AS c FROM internships WHERE offer_id = ? AND status IN ('pendiente_aprobacion','en_curso','finalizada')",
    )
    .get(application.offerId).c;
  if (capacity >= application.slots) {
    throw conflict('La oferta ya alcanzó el número máximo de pasantes asignados');
  }

  const academicTutor = db
    .prepare(
      `SELECT at.id, u.full_name AS fullName, u.active FROM academic_tutors at
       JOIN users u ON u.id = at.user_id WHERE at.id = ?`,
    )
    .get(input.academicTutorId);
  if (!academicTutor || !academicTutor.active) {
    throw unprocessable('Debes asignar un tutor académico válido y activo');
  }
  const businessTutor = db
    .prepare(
      `SELECT bt.id, bt.company_id AS companyId, u.full_name AS fullName, u.active
       FROM business_tutors bt JOIN users u ON u.id = bt.user_id WHERE bt.id = ?`,
    )
    .get(input.businessTutorId);
  if (!businessTutor || !businessTutor.active) {
    throw unprocessable('Debes asignar un tutor empresarial válido y activo');
  }
  if (businessTutor.companyId !== application.companyId) {
    throw unprocessable('El tutor empresarial debe pertenecer a la empresa de la oferta');
  }

  const student = db
    .prepare(
      `SELECT s.id, s.ci, s.career, u.full_name AS fullName
       FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?`,
    )
    .get(application.studentId);

  const startDate = input.startDate || application.startDate || todayIso();
  let endDate = input.endDate || application.endDate;
  if (!endDate) {
    const weeks = Math.max(1, Math.ceil(application.totalHours / application.weeklyHours));
    endDate = addWeeks(startDate, weeks);
  }
  if (endDate < startDate) {
    throw unprocessable('La fecha de culminación no puede ser anterior al inicio de la pasantía');
  }

  return transaction(() => {
    db.prepare(
      `UPDATE applications SET status = 'aceptada', business_tutor_id = ?,
       decided_by = ?, decided_at = datetime('now') WHERE id = ?`,
    ).run(businessTutor.id, user.id, id);

    const acceptanceLetter = buildAcceptanceLetter({
      issueDate: todayIso(),
      coordinatorName: user.fullName,
      studentName: student.fullName,
      ci: student.ci,
      companyName: application.companyName,
      offerTitle: application.title,
      startDate,
      endDate,
      totalHours: application.totalHours,
      weeklyHours: application.weeklyHours,
      academicTutorName: academicTutor.fullName,
      businessTutorName: businessTutor.fullName,
    });

    const result = db
      .prepare(
        `INSERT INTO internships
         (application_id, offer_id, student_id, company_id, academic_tutor_id, business_tutor_id,
          status, company_approved, coordinator_approved, start_date, end_date, total_hours,
          acceptance_letter, approved_by, approved_at)
         VALUES (?, ?, ?, ?, ?, ?, 'en_curso', 1, 1, ?, ?, ?, ?, ?, datetime('now'))`,
      )
      .run(
        id,
        application.offerId,
        application.studentId,
        application.companyId,
        academicTutor.id,
        businessTutor.id,
        startDate,
        endDate,
        application.totalHours,
        acceptanceLetter,
        user.id,
      );
    const internshipId = Number(result.lastInsertRowid);

    logEvent({
      entityType: 'postulacion',
      entityId: id,
      fromStatus: application.status,
      toStatus: 'aceptada',
      note: 'Doble validación completada: empresa + coordinación. Pasantía formalizada.',
      actorId: user.id,
    });
    logEvent({
      entityType: 'pasantia',
      entityId: internshipId,
      toStatus: 'en_curso',
      note: `Pasantía iniciada con ${academicTutor.fullName} (académico) y ${businessTutor.fullName} (empresarial)`,
      actorId: user.id,
    });

    const approvedCount = db
      .prepare(
        "SELECT COUNT(*) AS c FROM internships WHERE offer_id = ? AND status IN ('pendiente_aprobacion','en_curso','finalizada')",
      )
      .get(application.offerId).c;
    if (approvedCount >= application.slots) {
      db.prepare("UPDATE offers SET status = 'cerrada' WHERE id = ? AND status = 'publicada'").run(
        application.offerId,
      );
      logEvent({
        entityType: 'oferta',
        entityId: application.offerId,
        fromStatus: 'publicada',
        toStatus: 'cerrada',
        note: 'Oferta cerrada automáticamente: vacantes completas',
        actorId: user.id,
      });
    }

    return db.prepare('SELECT * FROM internships WHERE id = ?').get(internshipId);
  });
}

export function withdrawApplication(user, id) {
  const application = getApplicationRecord(id);
  if (!application) throw notFound('Postulación no encontrada');
  if (user.role !== 'estudiante' || application.studentId !== user.student.id) {
    throw forbidden('Solo el estudiante puede retirar su postulación');
  }
  if (!['postulada', 'en_revision', 'preseleccionada'].includes(application.status)) {
    throw unprocessable('La postulación ya no puede retirarse');
  }
  return transaction(() => {
    db.prepare(
      "UPDATE applications SET status = 'retirada', decided_at = datetime('now') WHERE id = ?",
    ).run(id);
    logEvent({
      entityType: 'postulacion',
      entityId: id,
      fromStatus: application.status,
      toStatus: 'retirada',
      note: 'Postulación retirada por el estudiante',
      actorId: user.id,
    });
    return getApplicationRecord(id);
  });
}