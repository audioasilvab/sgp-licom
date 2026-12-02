import { config } from '../config.js';
import { db, transaction } from '../db/index.js';
import { forbidden, notFound, unprocessable } from '../utils/errors.js';
import { getEvents, logEvent } from '../utils/events.js';

function baseOfferSelect(includeStudentApplication = false) {
  return `
    SELECT o.id, o.title, o.description, o.requirements, o.area, o.modality,
           o.slots, o.weekly_hours AS weeklyHours, o.total_hours AS totalHours,
           o.start_date AS startDate, o.end_date AS endDate, o.status,
           o.rejection_reason AS rejectionReason, o.created_at AS createdAt,
           o.validated_at AS validatedAt,
           c.id AS companyId, c.name AS companyName, c.sector AS companySector,
           c.verified AS companyVerified,
           (SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id) AS applicationsCount,
           (SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id AND a.status = 'aceptada') AS acceptedCount,
           (SELECT COUNT(*) FROM internships i WHERE i.offer_id = o.id AND i.status IN ('en_curso','finalizada')) AS filledCount
           ${includeStudentApplication ? `, (SELECT a.status FROM applications a WHERE a.offer_id = o.id AND a.student_id = ? AND a.status IN ('postulada','en_revision','preseleccionada','aceptada') ORDER BY a.id DESC LIMIT 1) AS myApplicationStatus` : ''}
    FROM offers o
    JOIN companies c ON c.id = o.company_id`;
}

function shapeOffer(row) {
  if (!row) return null;
  return {
    ...row,
    companyVerified: Boolean(row.companyVerified),
    myApplicationStatus: row.myApplicationStatus || null,
  };
}

export function listOffers(user, filters = {}) {
  const isStudent = user.role === 'estudiante';
  const params = [];
  const select = baseOfferSelect(isStudent);
  if (isStudent) params.push(user.student.id);

  const conditions = [];
  if (user.role === 'empresa') {
    conditions.push('o.company_id = ?');
    params.push(user.company.id);
  } else if (!['coordinador', 'empresa'].includes(user.role)) {
    conditions.push("o.status = 'publicada'");
  }

  if (filters.status && ['coordinador', 'empresa'].includes(user.role)) {
    conditions.push('o.status = ?');
    params.push(filters.status);
  }
  if (filters.area) {
    conditions.push('o.area = ?');
    params.push(filters.area);
  }
  if (filters.modality) {
    conditions.push('o.modality = ?');
    params.push(filters.modality);
  }
  if (filters.companyId && user.role === 'coordinador') {
    conditions.push('o.company_id = ?');
    params.push(filters.companyId);
  }
  if (filters.search) {
    conditions.push('(o.title LIKE ? OR o.description LIKE ? OR c.name LIKE ? OR o.area LIKE ?)');
    const term = `%${filters.search}%`;
    params.push(term, term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`${select} ${where} ORDER BY o.created_at DESC, o.id DESC LIMIT 200`)
    .all(...params);
  return rows.map(shapeOffer);
}

export function getOfferRecord(id) {
  const row = db.prepare(`${baseOfferSelect(false)} WHERE o.id = ?`).get(id);
  return row ? shapeOffer(row) : null;
}

export function getOfferForUser(user, id) {
  const offer = getOfferRecord(id);
  if (!offer) throw notFound('Oferta de pasantía no encontrada');
  if (user.role === 'coordinador') return offer;
  if (user.role === 'empresa') {
    if (offer.companyId !== user.company.id) throw forbidden('La oferta no pertenece a tu empresa');
    return offer;
  }
  if (offer.status !== 'publicada') throw notFound('La oferta no está disponible');
  return offer;
}

function validateOfferDates(startDate, endDate) {
  if (startDate && endDate && endDate < startDate) {
    throw unprocessable('La fecha de culminación no puede ser anterior a la fecha de inicio');
  }
}

function validateOfferHours(totalHours, weeklyHours) {
  if (totalHours < config.minHours) {
    throw unprocessable(
      `La oferta debe cumplir al menos ${config.minHours} horas según el reglamento de pasantías`,
    );
  }
  if (weeklyHours > config.maxWeeklyHours) {
    throw unprocessable(
      `La carga semanal no puede exceder ${config.maxWeeklyHours} horas`,
    );
  }
}

export function createOffer(user, input) {
  if (user.role !== 'empresa') throw forbidden();
  if (!user.company.verified) {
    throw unprocessable('Tu empresa debe ser verificada por la coordinación antes de publicar ofertas');
  }
  validateOfferDates(input.startDate, input.endDate);
  validateOfferHours(input.totalHours, input.weeklyHours);

  return transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO offers
         (company_id, title, description, requirements, area, modality, slots,
          weekly_hours, total_hours, start_date, end_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        user.company.id,
        input.title.trim(),
        input.description.trim(),
        input.requirements?.trim() || null,
        input.area?.trim() || null,
        input.modality,
        input.slots,
        input.weeklyHours,
        input.totalHours,
        input.startDate || null,
        input.endDate || null,
      );
    const offerId = Number(result.lastInsertRowid);
    logEvent({
      entityType: 'oferta',
      entityId: offerId,
      toStatus: 'pendiente',
      note: 'Oferta registrada por la empresa y enviada a validación',
      actorId: user.id,
    });
    return getOfferRecord(offerId);
  });
}

export function updateOffer(user, id, input) {
  const offer = getOfferForUser(user, id);
  if (user.role === 'empresa' && offer.companyId !== user.company.id) throw forbidden();
  if (offer.status === 'cerrada') throw unprocessable('No se puede editar una oferta cerrada');

  const totalHours = input.totalHours ?? offer.totalHours;
  const weeklyHours = input.weeklyHours ?? offer.weeklyHours;
  const startDate = input.startDate || offer.startDate || null;
  const endDate = input.endDate || offer.endDate || null;
  validateOfferDates(startDate, endDate);
  validateOfferHours(totalHours, weeklyHours);

  return transaction(() => {
    const resetsValidation = offer.status !== 'pendiente';
    db.prepare(
      `UPDATE offers SET title = ?, description = ?, requirements = ?, area = ?,
       modality = ?, slots = ?, weekly_hours = ?, total_hours = ?, start_date = ?, end_date = ?,
       status = ?, rejection_reason = NULL, validated_by = NULL, validated_at = NULL
       WHERE id = ?`,
    ).run(
      input.title?.trim() || offer.title,
      input.description?.trim() || offer.description,
      input.requirements !== undefined ? input.requirements?.trim() || null : offer.requirements,
      input.area !== undefined ? input.area?.trim() || null : offer.area,
      input.modality || offer.modality,
      input.slots ?? offer.slots,
      weeklyHours,
      totalHours,
      startDate,
      endDate,
      resetsValidation ? 'pendiente' : offer.status,
      id,
    );
    if (resetsValidation) {
      logEvent({
        entityType: 'oferta',
        entityId: id,
        fromStatus: offer.status,
        toStatus: 'pendiente',
        note: 'Oferta modificada; requiere nueva validación',
        actorId: user.id,
      });
    }
    return getOfferRecord(id);
  });
}

export function validateOffer(actor, id, decision, reason) {
  const offer = getOfferRecord(id);
  if (!offer) throw notFound('Oferta no encontrada');
  if (offer.status !== 'pendiente') {
    throw unprocessable('Solo pueden validarse ofertas en estado pendiente');
  }
  const company = db
    .prepare('SELECT verified FROM companies WHERE id = ?')
    .get(offer.companyId);
  if (!company?.verified) {
    throw unprocessable('La empresa debe estar verificada antes de publicar sus ofertas');
  }
  if (decision === 'rechazar' && !reason?.trim()) {
    throw unprocessable('Debes indicar el motivo del rechazo');
  }
  return transaction(() => {
    const status = decision === 'publicar' ? 'publicada' : 'rechazada';
    db.prepare(
      `UPDATE offers SET status = ?, rejection_reason = ?, validated_by = ?, validated_at = datetime('now')
       WHERE id = ?`,
    ).run(status, decision === 'rechazar' ? reason.trim() : null, actor.id, id);
    logEvent({
      entityType: 'oferta',
      entityId: id,
      fromStatus: offer.status,
      toStatus: status,
      note:
        decision === 'publicar'
          ? 'Oferta validada y publicada por la coordinación'
          : `Oferta rechazada: ${reason.trim()}`,
      actorId: actor.id,
    });
    return getOfferRecord(id);
  });
}

export function closeOffer(user, id, reason = null) {
  const offer = getOfferRecord(id);
  if (!offer) throw notFound('Oferta no encontrada');
  if (user.role === 'empresa' && offer.companyId !== user.company.id) {
    throw forbidden('La oferta no pertenece a tu empresa');
  }
  if (!['coordinador', 'empresa'].includes(user.role)) throw forbidden();
  if (offer.status === 'cerrada') throw unprocessable('La oferta ya está cerrada');
  return transaction(() => {
    db.prepare("UPDATE offers SET status = 'cerrada' WHERE id = ?").run(id);
    logEvent({
      entityType: 'oferta',
      entityId: id,
      fromStatus: offer.status,
      toStatus: 'cerrada',
      note: reason?.trim() || 'Oferta cerrada',
      actorId: user.id,
    });
    return getOfferRecord(id);
  });
}

export function getOfferDetail(user, id) {
  const offer = getOfferForUser(user, id);
  const detail = { ...offer, events: getEvents('oferta', id) };
  if (user.role === 'estudiante' && user.student) {
    const application = db
      .prepare(
        `SELECT status FROM applications
         WHERE offer_id = ? AND student_id = ?
           AND status IN ('postulada','en_revision','preseleccionada','aceptada')
         ORDER BY id DESC LIMIT 1`,
      )
      .get(id, user.student.id);
    detail.myApplicationStatus = application?.status || null;
  }
  return detail;
}