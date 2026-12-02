import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../config.js';
import { closeDb, db, transaction } from './index.js';
import { hashPassword } from '../utils/security.js';

export const DEMO_PASSWORD = 'Pasantia123*';

export const DEMO_ACCOUNTS = [
  { role: 'Coordinador', email: 'coordinador@pasantias.edu.ve' },
  { role: 'Estudiante', email: 'estudiante@pasantias.edu.ve' },
  { role: 'Estudiante (postulación en revisión)', email: 'carlos@pasantias.edu.ve' },
  { role: 'Empresa', email: 'empresa@techsoluciones.com' },
  { role: 'Tutor académico', email: 'tutor.academico@pasantias.edu.ve' },
  { role: 'Tutor empresarial', email: 'tutor.empresarial@techsoluciones.com' },
];

function addDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function insertUser({ email, role, fullName, phone = null }) {
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, role, full_name, phone)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(email, hashPassword(DEMO_PASSWORD), role, fullName, phone);
  return Number(result.lastInsertRowid);
}

export function seedDemoData({ force = false } = {}) {
  const existing = Number(db.prepare('SELECT COUNT(*) AS count FROM users').get().count);
  if (existing > 0 && !force) {
    return { seeded: false, reason: 'La base de datos ya contiene información' };
  }

  return transaction(() => {
    const coordinatorId = insertUser({
      email: 'coordinador@pasantias.edu.ve',
      role: 'coordinador',
      fullName: 'Prof. Andrés Silva',
      phone: '+58 424-0000001',
    });

    const studentUser = insertUser({
      email: 'estudiante@pasantias.edu.ve',
      role: 'estudiante',
      fullName: 'Ana Rodríguez',
      phone: '+58 424-0000002',
    });
    const studentId = Number(
      db
        .prepare(
          `INSERT INTO students (user_id, ci, career, semester, credits_approved)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(studentUser, '28555111', 'Licenciatura en Computación', 9, 168).lastInsertRowid,
    );

    const student2User = insertUser({
      email: 'carlos@pasantias.edu.ve',
      role: 'estudiante',
      fullName: 'Carlos Rojas',
      phone: '+58 424-0000003',
    });
    const student2Id = Number(
      db
        .prepare(
          `INSERT INTO students (user_id, ci, career, semester, credits_approved)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(student2User, '27999888', 'Licenciatura en Computación', 8, 150).lastInsertRowid,
    );

    const companyUser = insertUser({
      email: 'empresa@techsoluciones.com',
      role: 'empresa',
      fullName: 'Ing. Daniela Torres',
      phone: '+58 261-7000001',
    });
    const companyId = Number(
      db
        .prepare(
          `INSERT INTO companies (user_id, name, rif, sector, address, contact_name, contact_phone, website, verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          companyUser,
          'Tech Soluciones C.A.',
          'J-30123456-7',
          'Tecnología de la Información',
          'Av. 5 de Julio, Maracaibo, Zulia',
          'Ing. Daniela Torres',
          '+58 261-7000001',
          'https://techsoluciones.example.com',
        ).lastInsertRowid,
    );

    const company2User = insertUser({
      email: 'empresa@datalab.com',
      role: 'empresa',
      fullName: 'Lic. Manuel Pérez',
      phone: '+58 261-7000002',
    });
    const company2Id = Number(
      db
        .prepare(
          `INSERT INTO companies (user_id, name, rif, sector, address, contact_name, contact_phone, website, verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
        )
        .run(
          company2User,
          'DataLab Consultores',
          'J-40999888-1',
          'Analítica de Datos',
          'Calle 77, Maracaibo, Zulia',
          'Lic. Manuel Pérez',
          '+58 261-7000002',
          'https://datalab.example.com',
        ).lastInsertRowid,
    );

    const academicUser = insertUser({
      email: 'tutor.academico@pasantias.edu.ve',
      role: 'tutor_academico',
      fullName: 'Prof. Luis Pérez',
      phone: '+58 424-0000004',
    });
    const academicTutorId = Number(
      db
        .prepare('INSERT INTO academic_tutors (user_id, department) VALUES (?, ?)')
        .run(academicUser, 'Departamento de Computación').lastInsertRowid,
    );

    const academicUser2 = insertUser({
      email: 'tutor.academico2@pasantias.edu.ve',
      role: 'tutor_academico',
      fullName: 'Profa. Carmen Núñez',
      phone: '+58 424-0000005',
    });
    db.prepare('INSERT INTO academic_tutors (user_id, department) VALUES (?, ?)').run(
      academicUser2,
      'Departamento de Computación',
    );

    const businessUser = insertUser({
      email: 'tutor.empresarial@techsoluciones.com',
      role: 'tutor_empresarial',
      fullName: 'Ing. María González',
      phone: '+58 261-7000003',
    });
    const businessTutorId = Number(
      db
        .prepare('INSERT INTO business_tutors (user_id, company_id, position) VALUES (?, ?, ?)')
        .run(businessUser, companyId, 'Líder de Desarrollo').lastInsertRowid,
    );

    const businessUser2 = insertUser({
      email: 'tutor.empresarial2@techsoluciones.com',
      role: 'tutor_empresarial',
      fullName: 'Ing. Pedro Ramírez',
      phone: '+58 261-7000004',
    });
    db.prepare('INSERT INTO business_tutors (user_id, company_id, position) VALUES (?, ?, ?)').run(
      businessUser2,
      companyId,
      'Analista de Datos Senior',
    );

    const startDate = addDays(14);
    const endDate = addDays(98);
    const totalHours = Math.max(config.minHours, 240);
    const weeklyHours = Math.min(20, config.maxWeeklyHours);

    const offer1 = Number(
      db
        .prepare(
          `INSERT INTO offers
           (company_id, title, description, requirements, area, modality, slots, weekly_hours,
            total_hours, start_date, end_date, status, validated_by, validated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicada', ?, datetime('now'))`,
        )
        .run(
          companyId,
          'Desarrollador Web Full Stack',
          'Desarrollo de módulos web para la plataforma de gestión interna de la empresa, participando en el diseño, implementación y pruebas de funcionalidades.',
          'Conocimientos de JavaScript, Node.js, HTML, CSS y bases de datos relacionales. Capacidad de trabajo en equipo.',
          'Desarrollo de Software',
          'hibrido',
          2,
          weeklyHours,
          totalHours,
          startDate,
          endDate,
          coordinatorId,
        ).lastInsertRowid,
    );

    const offer2 = Number(
      db
        .prepare(
          `INSERT INTO offers
           (company_id, title, description, requirements, area, modality, slots, weekly_hours,
            total_hours, start_date, end_date, status, validated_by, validated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'publicada', ?, datetime('now'))`,
        )
        .run(
          companyId,
          'Analista de Datos Junior',
          'Apoyo en la limpieza, transformación y visualización de datos para la toma de decisiones, elaborando reportes periódicos y tableros de control.',
          'Conocimientos de SQL, hojas de cálculo y fundamentos de estadística. Manejo de Python deseable.',
          'Ciencia de Datos',
          'remoto',
          1,
          weeklyHours,
          totalHours,
          startDate,
          endDate,
          coordinatorId,
        ).lastInsertRowid,
    );

    db.prepare(
      `INSERT INTO offers
       (company_id, title, description, requirements, area, modality, slots, weekly_hours,
        total_hours, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      companyId,
      'Soporte Técnico y Redes',
      'Atención de incidencias de primer nivel, configuración de equipos y apoyo en el mantenimiento de la infraestructura de red de la empresa.',
      'Conocimientos de redes, sistemas operativos y atención al usuario.',
      'Infraestructura',
      'presencial',
      1,
      16,
      Math.max(config.minHours, 240),
      startDate,
      endDate,
    );

    db.prepare(
      `INSERT INTO offers
       (company_id, title, description, requirements, area, modality, slots, weekly_hours,
        total_hours, start_date, end_date)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      company2Id,
      'Asistente de Investigación en IA',
      'Apoyo en la recolección y preparación de datos para modelos de aprendizaje automático, documentación de experimentos y elaboración de reportes.',
      'Fundamentos de machine learning, Python y estadística.',
      'Inteligencia Artificial',
      'remoto',
      1,
      15,
      Math.max(config.minHours, 240),
      startDate,
      endDate,
    );

    const applicationId = Number(
      db
        .prepare(
          `INSERT INTO applications (offer_id, student_id, cover_letter, status, decision_notes, decided_by, decided_at)
           VALUES (?, ?, ?, 'en_revision', ?, ?, datetime('now'))`,
        )
        .run(
          offer2,
          student2Id,
          'Me interesa formar parte del equipo de datos para aplicar los conocimientos adquiridos en la carrera y fortalecer mis habilidades analíticas.',
          'Currículum recibido. Pendiente de entrevista.',
          companyUser,
        ).lastInsertRowid,
    );

    db.prepare(
      `INSERT INTO process_events (entity_type, entity_id, to_status, note, actor_id)
       VALUES ('postulacion', ?, 'postulada', 'Postulación enviada a "Analista de Datos Junior"', ?)`,
    ).run(applicationId, student2User);
    db.prepare(
      `INSERT INTO process_events (entity_type, entity_id, from_status, to_status, note, actor_id)
       VALUES ('postulacion', ?, 'postulada', 'en_revision', 'Postulación en revisión', ?)`,
    ).run(applicationId, companyUser);

    return {
      seeded: true,
      credentials: DEMO_ACCOUNTS.map((account) => ({ ...account, password: DEMO_PASSWORD })),
      ids: { coordinatorId, studentId, companyId, academicTutorId, businessTutorId, offer1 },
    };
  });
}

export function ensureSeed() {
  if (!config.seedDemo) return { seeded: false, reason: 'SEED_DEMO desactivado' };
  return seedDemoData();
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const result = seedDemoData({ force: process.argv.includes('--force') });
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('No se pudo cargar la base de datos de demostración:', error.message);
    process.exitCode = 1;
  } finally {
    closeDb();
  }
}