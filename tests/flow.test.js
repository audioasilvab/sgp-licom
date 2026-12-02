import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { once } from 'node:events';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pasantias-test-'));
process.env.NODE_ENV = 'test';
process.env.DB_FILE = path.join(tmpDir, 'test.db');
process.env.JWT_SECRET = 'test-secret-para-pruebas-automatizadas';
process.env.MIN_HOURS = '10';
process.env.MAX_WEEKLY_HOURS = '40';
process.env.SEED_DEMO = 'true';

let server;
let baseUrl;
let closeDb;
let seedResult;

function createAgent() {
  let cookie = '';
  return async function request(method, url, body) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await fetch(`${baseUrl}${url}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookies = response.headers.getSetCookie?.() || [];
    const tokenCookie = setCookies.find((entry) => entry.startsWith('pasantias_token='));
    if (tokenCookie) cookie = tokenCookie.split(';')[0];
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, data: json, text, headers: response.headers };
  };
}

async function login(email, password = 'Pasantia123*') {
  const agent = createAgent();
  const response = await agent('POST', '/api/auth/login', { email, password });
  assert.equal(response.status, 200, `login ${email}: ${response.text}`);
  return agent;
}

function isoDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

before(async () => {
  const { default: app } = await import('../src/app.js');
  const seedModule = await import('../src/db/seed.js');
  const dbModule = await import('../src/db/index.js');
  closeDb = dbModule.closeDb;
  seedResult = seedModule.seedDemoData();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) {
    server.close();
    await once(server, 'close');
  }
  closeDb?.();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('healthcheck y seguridad de rutas', async () => {
  const anon = createAgent();
  const health = await anon('GET', '/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.data.status, 'ok');

  const unauthorized = await anon('GET', '/api/reports/dashboard');
  assert.equal(unauthorized.status, 401);

  const loginWithBadPassword = await anon('POST', '/api/auth/login', {
    email: 'coordinador@pasantias.edu.ve',
    password: 'incorrecta',
  });
  assert.equal(loginWithBadPassword.status, 401);
});

test('flujo completo: oferta, postulación, aprobación, horas, evaluación y constancia', async () => {
  assert.equal(seedResult.seeded, true);
  const coordinator = await login('coordinador@pasantias.edu.ve');
  const student = await login('estudiante@pasantias.edu.ve');
  const company = await login('empresa@techsoluciones.com');
  const academicTutor = await login('tutor.academico@pasantias.edu.ve');
  const businessTutor = await login('tutor.empresarial@techsoluciones.com');

  const me = await coordinator('GET', '/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.data.data.role, 'coordinador');

  const newOffer = await company('POST', '/api/offers', {
    title: 'Practicante de Automatización',
    description:
      'Desarrollo de scripts de automatización y apoyo en la integración de servicios internos de la empresa.',
    requirements: 'JavaScript, Node.js y bases de datos.',
    area: 'Automatización',
    modality: 'remoto',
    slots: 1,
    weeklyHours: 5,
    totalHours: 10,
    startDate: isoDate(0),
    endDate: isoDate(40),
  });
  assert.equal(newOffer.status, 201, newOffer.text);
  assert.equal(newOffer.data.data.status, 'pendiente');
  const offerId = newOffer.data.data.id;

  const validate = await coordinator('PATCH', `/api/offers/${offerId}/validate`, {
    decision: 'publicar',
  });
  assert.equal(validate.status, 200, validate.text);
  assert.equal(validate.data.data.status, 'publicada');

  const application = await student('POST', `/api/offers/${offerId}/applications`, {
    coverLetter:
      'Deseo realizar mis pasantías en esta organización para aplicar mis conocimientos de desarrollo y automatización.',
  });
  assert.equal(application.status, 201, application.text);
  const applicationId = application.data.data.id;

  const duplicate = await student('POST', `/api/offers/${offerId}/applications`, {
    coverLetter:
      'Intento duplicado que debe ser bloqueado por la regla de una sola postulación activa.',
  });
  assert.equal(duplicate.status, 409);

  const applications = await company('GET', '/api/applications');
  assert.equal(applications.status, 200);
  assert.ok(applications.data.data.some((item) => item.id === applicationId));

  const decision = await company('PATCH', `/api/applications/${applicationId}/decision`, {
    status: 'preseleccionada',
    notes: 'Cumple con los requisitos. Preseleccionado para la pasantía.',
  });
  assert.equal(decision.status, 200, decision.text);
  assert.equal(decision.data.data.status, 'preseleccionada');

  const academicUsers = await coordinator('GET', '/api/users?role=tutor_academico');
  assert.equal(academicUsers.status, 200);
  const academic = academicUsers.data.data.find(
    (item) => item.email === 'tutor.academico@pasantias.edu.ve',
  );
  assert.ok(academic?.academicTutorId);

  const businessUsers = await coordinator('GET', '/api/users?role=tutor_empresarial');
  const business = businessUsers.data.data.find(
    (item) => item.email === 'tutor.empresarial@techsoluciones.com',
  );
  assert.ok(business?.businessTutorId);

  const approval = await coordinator('POST', `/api/applications/${applicationId}/approve`, {
    academicTutorId: academic.academicTutorId,
    businessTutorId: business.businessTutorId,
    startDate: isoDate(0),
    endDate: isoDate(40),
  });
  assert.equal(approval.status, 201, approval.text);
  const internshipId = approval.data.data.id;

  const internships = await student('GET', '/api/internships');
  assert.equal(internships.status, 200);
  assert.equal(internships.data.data.length, 1);
  assert.equal(internships.data.data[0].status, 'en_curso');

  const hours = await student('POST', `/api/internships/${internshipId}/hours`, {
    logDate: isoDate(0),
    hours: 10,
    description: 'Desarrollo de scripts de automatización y pruebas de integración.',
  });
  assert.equal(hours.status, 201, hours.text);
  const logId = hours.data.data.id;

  const tooManyHours = await student('POST', `/api/internships/${internshipId}/hours`, {
    logDate: isoDate(0),
    hours: 1,
    description: 'Intento de exceder la carga horaria total de la pasantía.',
  });
  assert.equal(tooManyHours.status, 422);

  const validateHours = await businessTutor(
    'PATCH',
    `/api/internships/${internshipId}/hours/${logId}`,
    { status: 'validada', notes: 'Actividades verificadas en el puesto de trabajo.' },
  );
  assert.equal(validateHours.status, 200, validateHours.text);
  assert.equal(validateHours.data.data.validatedHours, 10);

  const earlyFinalize = await coordinator('PATCH', `/api/internships/${internshipId}/finalize`);
  assert.equal(earlyFinalize.status, 422);

  const academicEvaluation = await academicTutor(
    'POST',
    `/api/internships/${internshipId}/evaluations`,
    {
      score: 18,
      comments: 'Cumplió satisfactoriamente con las actividades académicas planificadas.',
    },
  );
  assert.equal(academicEvaluation.status, 201, academicEvaluation.text);

  const businessEvaluation = await businessTutor(
    'POST',
    `/api/internships/${internshipId}/evaluations`,
    {
      score: 19,
      comments: 'Excelente desempeño, puntualidad y compromiso con el equipo de trabajo.',
    },
  );
  assert.equal(businessEvaluation.status, 201, businessEvaluation.text);

  const finalize = await coordinator('PATCH', `/api/internships/${internshipId}/finalize`);
  assert.equal(finalize.status, 200, finalize.text);
  assert.equal(finalize.data.data.status, 'finalizada');
  assert.ok(finalize.data.data.certificate);

  const certificate = await student('GET', `/api/internships/${internshipId}/certificate`);
  assert.equal(certificate.status, 200);
  assert.match(certificate.data.data.html, /CONSTANCIA DE CULMINACIÓN/);

  const report = await coordinator('GET', '/api/reports/internships');
  assert.equal(report.status, 200);
  assert.equal(report.data.data.summary.finished, 1);
  assert.equal(report.data.data.summary.validatedHours, 10);

  const csv = await coordinator('GET', '/api/reports/internships/export.csv');
  assert.equal(csv.status, 200);
  assert.match(csv.text, /Estudiante/);
  assert.match(csv.text, /finalizada/);
});

test('registro público y control de permisos por rol', async () => {
  const anon = createAgent();
  const registration = await anon('POST', '/api/auth/register', {
    type: 'estudiante',
    email: 'nuevo.estudiante@example.com',
    password: 'Segura123*',
    fullName: 'Nuevo Estudiante',
    ci: '30111222',
    career: 'Licenciatura en Computación',
    semester: 6,
    creditsApproved: 100,
  });
  assert.equal(registration.status, 201, registration.text);
  assert.equal(registration.data.data.role, 'estudiante');

  const duplicate = await anon('POST', '/api/auth/register', {
    type: 'estudiante',
    email: 'nuevo.estudiante@example.com',
    password: 'Segura123*',
    fullName: 'Duplicado',
    ci: '30111223',
  });
  assert.equal(duplicate.status, 409);

  const student = await login('nuevo.estudiante@example.com', 'Segura123*');
  const createOffer = await student('POST', '/api/offers', {
    title: 'Oferta no permitida',
    description: 'Un estudiante no debería poder crear ofertas de pasantías.',
    modality: 'remoto',
    slots: 1,
    weeklyHours: 5,
    totalHours: 10,
  });
  assert.equal(createOffer.status, 403);

  const forbiddenUsers = await student('GET', '/api/users');
  assert.equal(forbiddenUsers.status, 403);

  const profile = await student('PUT', '/api/users/profile', {
    fullName: 'Nuevo Estudiante Actualizado',
    semester: 7,
  });
  assert.equal(profile.status, 200, profile.text);
  assert.equal(profile.data.data.fullName, 'Nuevo Estudiante Actualizado');
});

test('empresa no verificada no puede publicar ofertas', async () => {
  const company = await login('empresa@datalab.com');
  const response = await company('POST', '/api/offers', {
    title: 'Oferta de empresa sin verificar',
    description:
      'Esta empresa aún no ha sido verificada por la coordinación y no debe poder publicar.',
    modality: 'remoto',
    slots: 1,
    weeklyHours: 5,
    totalHours: 10,
    startDate: isoDate(0),
    endDate: isoDate(40),
  });
  assert.equal(response.status, 422);
});