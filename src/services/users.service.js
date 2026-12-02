import { db, transaction } from '../db/index.js';
import { hashPassword } from '../utils/security.js';
import { conflict, forbidden, notFound, unprocessable } from '../utils/errors.js';
import { logEvent } from '../utils/events.js';

const SESSION_SQL = `
  SELECT u.id, u.email, u.role, u.full_name AS fullName, u.phone, u.active,
         u.created_at AS createdAt,
         s.id AS studentId, s.ci, s.career, s.semester, s.credits_approved AS creditsApproved,
         c.id AS companyId, c.name AS companyName, c.rif, c.sector, c.address,
         c.contact_name AS contactName, c.contact_phone AS contactPhone, c.website,
         c.verified AS companyVerified,
         at.id AS academicTutorId, at.department,
         bt.id AS businessTutorId, bt.position AS businessTutorPosition,
         bt.company_id AS businessTutorCompanyId
  FROM users u
  LEFT JOIN students s ON s.user_id = u.id
  LEFT JOIN companies c ON c.user_id = u.id
  LEFT JOIN academic_tutors at ON at.user_id = u.id
  LEFT JOIN business_tutors bt ON bt.user_id = u.id
  WHERE u.id = ?`;

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    fullName: row.fullName,
    phone: row.phone,
    active: Boolean(row.active),
    createdAt: row.createdAt,
    student: row.studentId
      ? {
          id: row.studentId,
          ci: row.ci,
          career: row.career,
          semester: row.semester,
          creditsApproved: row.creditsApproved,
        }
      : null,
    company: row.companyId
      ? {
          id: row.companyId,
          name: row.companyName,
          rif: row.rif,
          sector: row.sector,
          address: row.address,
          contactName: row.contactName,
          contactPhone: row.contactPhone,
          website: row.website,
          verified: Boolean(row.companyVerified),
        }
      : null,
    academicTutor: row.academicTutorId
      ? { id: row.academicTutorId, department: row.department }
      : null,
    businessTutor: row.businessTutorId
      ? {
          id: row.businessTutorId,
          position: row.businessTutorPosition,
          companyId: row.businessTutorCompanyId,
        }
      : null,
  };
}

export function getUserById(id) {
  return serializeUser(db.prepare(SESSION_SQL).get(id));
}

export function getUserByEmail(email) {
  return db.prepare(SESSION_SQL).get(email);
}

export function getAuthRecord(email) {
  return db
    .prepare('SELECT id, email, role, password_hash AS passwordHash, active FROM users WHERE email = ?')
    .get(email);
}

function assertEmailAvailable(email, ignoreUserId = null) {
  const row = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (row && row.id !== ignoreUserId) {
    throw conflict('Ya existe una cuenta registrada con ese correo electrónico');
  }
}

export function createStudentAccount(input) {
  return transaction(() => {
    assertEmailAvailable(input.email);
    if (db.prepare('SELECT id FROM students WHERE ci = ?').get(input.ci)) {
      throw conflict('Ya existe un estudiante registrado con esa cédula');
    }
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, phone)
         VALUES (?, ?, 'estudiante', ?, ?)`,
      )
      .run(
        input.email.toLowerCase().trim(),
        hashPassword(input.password),
        input.fullName.trim(),
        input.phone?.trim() || null,
      );
    const userId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO students (user_id, ci, career, semester, credits_approved)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(
      userId,
      input.ci.trim(),
      input.career?.trim() || 'Licenciatura en Computación',
      input.semester ?? null,
      input.creditsApproved ?? 0,
    );
    return getUserById(userId);
  });
}

export function createCompanyAccount(input) {
  return transaction(() => {
    assertEmailAvailable(input.email);
    if (input.rif && db.prepare('SELECT id FROM companies WHERE rif = ?').get(input.rif)) {
      throw conflict('Ya existe una empresa registrada con ese RIF');
    }
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, phone)
         VALUES (?, ?, 'empresa', ?, ?)`,
      )
      .run(
        input.email.toLowerCase().trim(),
        hashPassword(input.password),
        input.contactName?.trim() || input.companyName.trim(),
        input.phone?.trim() || input.contactPhone?.trim() || null,
      );
    const userId = Number(result.lastInsertRowid);
    db.prepare(
      `INSERT INTO companies (user_id, name, rif, sector, address, contact_name, contact_phone, website)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
      input.companyName.trim(),
      input.rif?.trim() || null,
      input.sector?.trim() || null,
      input.address?.trim() || null,
      input.contactName?.trim() || null,
      input.contactPhone?.trim() || null,
      input.website?.trim() || null,
    );
    return getUserById(userId);
  });
}

export function createStaffUser(input, actorId) {
  const allowedRoles = ['coordinador', 'tutor_academico', 'tutor_empresarial'];
  if (!allowedRoles.includes(input.role)) {
    throw unprocessable('El rol indicado no puede crearse desde este módulo');
  }
  if (input.role === 'tutor_empresarial') {
    if (!input.companyId) throw unprocessable('Debes seleccionar la empresa del tutor empresarial');
    const company = db.prepare('SELECT id FROM companies WHERE id = ?').get(input.companyId);
    if (!company) throw notFound('La empresa seleccionada no existe');
  }
  return transaction(() => {
    assertEmailAvailable(input.email);
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, phone)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        input.email.toLowerCase().trim(),
        hashPassword(input.password),
        input.role,
        input.fullName.trim(),
        input.phone?.trim() || null,
      );
    const userId = Number(result.lastInsertRowid);
    if (input.role === 'tutor_academico') {
      db.prepare('INSERT INTO academic_tutors (user_id, department) VALUES (?, ?)').run(
        userId,
        input.department?.trim() || null,
      );
    } else if (input.role === 'tutor_empresarial') {
      db.prepare(
        'INSERT INTO business_tutors (user_id, company_id, position) VALUES (?, ?, ?)',
      ).run(userId, input.companyId, input.position?.trim() || null);
    }
    logEvent({
      entityType: 'usuario',
      entityId: userId,
      toStatus: input.role,
      note: 'Cuenta creada por la coordinación',
      actorId,
    });
    return getUserById(userId);
  });
}

export function createBusinessTutor(companyId, input, actorId) {
  const company = db.prepare('SELECT id FROM companies WHERE id = ?').get(companyId);
  if (!company) throw notFound('Empresa no encontrada');
  return transaction(() => {
    assertEmailAvailable(input.email);
    const result = db
      .prepare(
        `INSERT INTO users (email, password_hash, role, full_name, phone)
         VALUES (?, ?, 'tutor_empresarial', ?, ?)`,
      )
      .run(
        input.email.toLowerCase().trim(),
        hashPassword(input.password),
        input.fullName.trim(),
        input.phone?.trim() || null,
      );
    const userId = Number(result.lastInsertRowid);
    db.prepare(
      'INSERT INTO business_tutors (user_id, company_id, position) VALUES (?, ?, ?)',
    ).run(userId, companyId, input.position?.trim() || null);
    logEvent({
      entityType: 'usuario',
      entityId: userId,
      toStatus: 'tutor_empresarial',
      note: 'Tutor empresarial creado por la empresa',
      actorId,
    });
    return getUserById(userId);
  });
}

export function listUsers({ role, active, search } = {}) {
  const conditions = [];
  const params = [];
  if (role) {
    conditions.push('u.role = ?');
    params.push(role);
  }
  if (active !== undefined && active !== null && active !== '') {
    conditions.push('u.active = ?');
    params.push(active === 'true' || active === true ? 1 : 0);
  }
  if (search) {
    conditions.push('(u.full_name LIKE ? OR u.email LIKE ? OR s.ci LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.full_name AS fullName, u.phone, u.active,
              u.created_at AS createdAt, s.ci, s.career, s.semester,
              s.credits_approved AS creditsApproved, c.name AS companyName, c.verified AS companyVerified,
              at.id AS academicTutorId, at.department, bt.id AS businessTutorId,
              bt.position AS businessTutorPosition,
              bt.company_id AS businessTutorCompanyId, bc.name AS businessTutorCompanyName
       FROM users u
       LEFT JOIN students s ON s.user_id = u.id
       LEFT JOIN companies c ON c.user_id = u.id
       LEFT JOIN academic_tutors at ON at.user_id = u.id
       LEFT JOIN business_tutors bt ON bt.user_id = u.id
       LEFT JOIN companies bc ON bc.id = bt.company_id
       ${where}
       ORDER BY u.created_at DESC, u.id DESC`,
    )
    .all(...params);
  return rows.map((row) => ({ ...row, active: Boolean(row.active) }));
}

export function setUserActive(userId, active, actorId, actorUserId) {
  const user = db.prepare('SELECT id, role, active FROM users WHERE id = ?').get(userId);
  if (!user) throw notFound('Usuario no encontrado');
  if (userId === actorUserId) throw forbidden('No puedes desactivar tu propia cuenta');
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, userId);
  logEvent({
    entityType: 'usuario',
    entityId: userId,
    fromStatus: user.active ? 'activo' : 'inactivo',
    toStatus: active ? 'activo' : 'inactivo',
    note: active ? 'Cuenta activada' : 'Cuenta desactivada',
    actorId,
  });
  return getUserById(userId);
}

export function updateProfile(user, input) {
  return transaction(() => {
    const fullName = input.fullName?.trim();
    const phone = input.phone?.trim() || null;
    if (fullName) {
      db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(
        fullName,
        phone,
        user.id,
      );
    } else {
      db.prepare('UPDATE users SET phone = ? WHERE id = ?').run(phone, user.id);
    }

    if (user.role === 'estudiante') {
      if (input.ci) {
        const existing = db
          .prepare('SELECT id FROM students WHERE ci = ? AND user_id <> ?')
          .get(input.ci, user.id);
        if (existing) throw conflict('La cédula ya está registrada por otro estudiante');
      }
      db.prepare(
        `UPDATE students SET ci = COALESCE(?, ci), career = COALESCE(?, career),
         semester = COALESCE(?, semester), credits_approved = COALESCE(?, credits_approved)
         WHERE user_id = ?`,
      ).run(
        input.ci?.trim() || null,
        input.career?.trim() || null,
        input.semester ?? null,
        input.creditsApproved ?? null,
        user.id,
      );
    }

    if (user.role === 'empresa') {
      if (input.rif) {
        const existing = db
          .prepare('SELECT id FROM companies WHERE rif = ? AND user_id <> ?')
          .get(input.rif, user.id);
        if (existing) throw conflict('El RIF ya está registrado por otra empresa');
      }
      db.prepare(
        `UPDATE companies SET name = COALESCE(?, name), rif = COALESCE(?, rif),
         sector = COALESCE(?, sector), address = COALESCE(?, address),
         contact_name = COALESCE(?, contact_name), contact_phone = COALESCE(?, contact_phone),
         website = COALESCE(?, website)
         WHERE user_id = ?`,
      ).run(
        input.companyName?.trim() || null,
        input.rif?.trim() || null,
        input.sector?.trim() || null,
        input.address?.trim() || null,
        input.contactName?.trim() || null,
        input.contactPhone?.trim() || null,
        input.website?.trim() || null,
        user.id,
      );
    }

    if (user.role === 'tutor_academico') {
      db.prepare('UPDATE academic_tutors SET department = COALESCE(?, department) WHERE user_id = ?').run(
        input.department?.trim() || null,
        user.id,
      );
    }

    if (user.role === 'tutor_empresarial') {
      db.prepare(
        'UPDATE business_tutors SET position = COALESCE(?, position) WHERE user_id = ?',
      ).run(input.position?.trim() || null, user.id);
    }

    return getUserById(user.id);
  });
}

export function listCompanies({ search, verified } = {}) {
  const conditions = [];
  const params = [];
  if (verified !== undefined && verified !== null && verified !== '') {
    conditions.push('c.verified = ?');
    params.push(verified === 'true' || verified === true ? 1 : 0);
  }
  if (search) {
    conditions.push('(c.name LIKE ? OR c.rif LIKE ? OR c.sector LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  return db
    .prepare(
      `SELECT c.id, c.name, c.rif, c.sector, c.address, c.contact_name AS contactName,
              c.contact_phone AS contactPhone, c.website, c.verified,
              c.created_at AS createdAt, u.email,
              (SELECT COUNT(*) FROM offers o WHERE o.company_id = c.id) AS offersCount,
              (SELECT COUNT(*) FROM business_tutors bt WHERE bt.company_id = c.id) AS tutorsCount,
              (SELECT COUNT(*) FROM internships i WHERE i.company_id = c.id AND i.status = 'en_curso') AS activeInterns
       FROM companies c
       JOIN users u ON u.id = c.user_id
       ${where}
       ORDER BY c.verified ASC, c.name ASC`,
    )
    .all(...params)
    .map((row) => ({ ...row, verified: Boolean(row.verified) }));
}

export function getCompany(companyId) {
  const row = db
    .prepare(
      `SELECT c.*, u.email,
         (SELECT COUNT(*) FROM business_tutors bt WHERE bt.company_id = c.id) AS tutorsCount
       FROM companies c JOIN users u ON u.id = c.user_id WHERE c.id = ?`,
    )
    .get(companyId);
  if (!row) throw notFound('Empresa no encontrada');
  row.verified = Boolean(row.verified);
  return row;
}

export function verifyCompany(companyId, verified, actorId) {
  const company = db.prepare('SELECT id, name, verified FROM companies WHERE id = ?').get(companyId);
  if (!company) throw notFound('Empresa no encontrada');
  db.prepare('UPDATE companies SET verified = ? WHERE id = ?').run(verified ? 1 : 0, companyId);
  logEvent({
    entityType: 'empresa',
    entityId: companyId,
    fromStatus: company.verified ? 'verificada' : 'pendiente',
    toStatus: verified ? 'verificada' : 'pendiente',
    note: verified ? 'Empresa verificada por la coordinación' : 'Verificación retirada',
    actorId,
  });
  return getCompany(companyId);
}

export function setBusinessTutorActive(tutorId, companyId, active, actorId) {
  const row = db
    .prepare(
      `SELECT bt.id, bt.user_id AS userId, u.active
       FROM business_tutors bt JOIN users u ON u.id = bt.user_id
       WHERE bt.id = ?`,
    )
    .get(tutorId);
  if (!row) throw notFound('Tutor empresarial no encontrado');
  const tutor = db
    .prepare('SELECT company_id AS companyId FROM business_tutors WHERE id = ?')
    .get(tutorId);
  if (tutor.companyId !== companyId) {
    throw forbidden('El tutor no pertenece a tu empresa');
  }
  db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, row.userId);
  logEvent({
    entityType: 'usuario',
    entityId: row.userId,
    fromStatus: row.active ? 'activo' : 'inactivo',
    toStatus: active ? 'activo' : 'inactivo',
    note: 'Estado actualizado por la empresa',
    actorId,
  });
  return listBusinessTutors(companyId).find((tutorItem) => tutorItem.id === tutorId) || null;
}

export function listBusinessTutors(companyId) {
  return db
    .prepare(
      `SELECT bt.id, bt.position, bt.company_id AS companyId, c.name AS companyName,
              u.id AS userId, u.full_name AS fullName, u.email, u.phone, u.active
       FROM business_tutors bt
       JOIN users u ON u.id = bt.user_id
       JOIN companies c ON c.id = bt.company_id
       WHERE bt.company_id = ?
       ORDER BY u.full_name ASC`,
    )
    .all(companyId)
    .map((row) => ({ ...row, active: Boolean(row.active) }));
}

export function listAcademicTutors() {
  return db
    .prepare(
      `SELECT at.id, at.department, u.id AS userId, u.full_name AS fullName,
              u.email, u.phone, u.active
       FROM academic_tutors at
       JOIN users u ON u.id = at.user_id
       ORDER BY u.full_name ASC`,
    )
    .all()
    .map((row) => ({ ...row, active: Boolean(row.active) }));
}