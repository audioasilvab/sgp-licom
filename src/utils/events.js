import { db } from '../db/index.js';

export function logEvent({
  entityType,
  entityId,
  fromStatus = null,
  toStatus = null,
  note = null,
  actorId = null,
}) {
  db.prepare(
    `INSERT INTO process_events (entity_type, entity_id, from_status, to_status, note, actor_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(entityType, entityId, fromStatus, toStatus, note, actorId);
}

export function getEvents(entityType, entityId) {
  return db
    .prepare(
      `SELECT pe.id, pe.from_status AS fromStatus, pe.to_status AS toStatus, pe.note,
              pe.created_at AS createdAt, u.full_name AS actorName, u.role AS actorRole
       FROM process_events pe
       LEFT JOIN users u ON u.id = pe.actor_id
       WHERE pe.entity_type = ? AND pe.entity_id = ?
       ORDER BY pe.created_at ASC, pe.id ASC`,
    )
    .all(entityType, entityId);
}