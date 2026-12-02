import { api } from '../api.js';
import { state } from '../state.js';
import {
  ROLE_HOME_SUBTITLES,
  STATUS_LABELS,
  esc,
  firstName,
  formatDate,
  formatDateTime,
  formatNumber,
  pageHead,
  progressBlock,
  roleLabel,
  statCard,
  statusBadge,
} from '../ui.js';

function dashboardCards(stats) {
  const definitions = {
    coordinador: [
      ['Ofertas por validar', stats.pendingOffers, 'Requieren revisión', 'warning'],
      ['Empresas por verificar', stats.pendingCompanies, 'Pendientes de verificación', 'warning'],
      ['Pasantías en curso', stats.activeInternships, 'Seguimiento activo', ''],
      ['Horas validadas', stats.validatedHours, 'Total acumulado', 'success'],
      ['Horas por validar', stats.pendingHourLogs, 'Registros pendientes', 'warning'],
      ['Pasantías finalizadas', stats.finishedInternships, 'Con constancia emitida', 'success'],
    ],
    empresa: [
      ['Ofertas publicadas', stats.publishedOffers, 'Visibles para estudiantes', 'success'],
      ['Ofertas por validar', stats.pendingOffers, 'En revisión por la coordinación', 'warning'],
      ['Postulaciones por atender', stats.pendingApplications, 'Requieren tu decisión', 'warning'],
      ['Pasantes activos', stats.activeInternships, 'En ejecución', ''],
      ['Horas validadas', stats.validatedHours, 'Acreditadas a pasantes', 'success'],
      ['Tutores empresariales', stats.businessTutors, 'Registrados en la empresa', ''],
    ],
    estudiante: [
      ['Ofertas disponibles', stats.publishedOffers, 'Publicadas actualmente', 'success'],
      ['Mis postulaciones', stats.myApplications, 'Historial total', ''],
      ['Postulaciones activas', stats.activeApplications, 'En proceso', 'warning'],
      ['Horas validadas', stats.validatedHours, 'De tu pasantía', 'success'],
      ['Horas por validar', stats.pendingHourLogs, 'Esperando al tutor', 'warning'],
      [
        'Pasantía activa',
        stats.activeInternship ? 1 : 0,
        stats.activeInternship ? 'En ejecución' : 'Sin pasantía activa',
        '',
      ],
    ],
    tutor_academico: [
      ['Pasantías asignadas', stats.activeInternships, 'En curso', ''],
      ['Estudiantes acompañados', stats.students, 'Total histórico', 'success'],
      ['Evaluaciones pendientes', stats.pendingEvaluations, 'Requieren tu registro', 'warning'],
      ['Pasantías finalizadas', stats.finishedInternships, 'Con constancia', 'success'],
    ],
    tutor_empresarial: [
      ['Pasantes activos', stats.activeInternships, 'Bajo tu supervisión', ''],
      ['Horas por validar', stats.pendingHourLogs, 'Registros pendientes', 'warning'],
      ['Evaluaciones pendientes', stats.pendingEvaluations, 'Requieren tu registro', 'warning'],
      ['Horas validadas', stats.validatedHours, 'Acreditadas', 'success'],
      ['Pasantías finalizadas', stats.finishedInternships, 'Total histórico', 'success'],
    ],
  };
  return (definitions[state.me.role] || [])
    .map(([label, value, hint, tone]) => statCard(label, value, hint, tone))
    .join('');
}

function listPendingOffers(offers) {
  if (!offers.length) {
    return '<p class="muted small">No hay ofertas pendientes de validación.</p>';
  }
  return `<div class="list">${offers
    .map(
      (offer) => `
      <div class="list-item">
        <div class="list-item-main">
          <strong>${esc(offer.title)}</strong>
          <span>${esc(offer.companyName)} · ${formatNumber(offer.totalHours)} h · ${formatDateTime(offer.createdAt)}</span>
        </div>
        <button type="button" class="btn btn-accent btn-sm" data-action="validate-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Validar</button>
      </div>`,
    )
    .join('')}</div>`;
}

function listInternshipsMini(internships) {
  if (!internships.length) {
    return '<p class="muted small">No hay pasantías para mostrar.</p>';
  }
  return `<div class="list">${internships
    .map(
      (internship) => `
      <div class="list-item">
        <div class="list-item-main">
          <strong>${esc(internship.studentName)}</strong>
          <span>${esc(internship.offerTitle)} · ${esc(internship.companyName)}</span>
          <div style="margin-top: 6px">${progressBlock(internship.progress, internship.validatedHours, internship.totalHours)}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" data-action="view-internship" data-id="${internship.id}">Abrir</button>
      </div>`,
    )
    .join('')}</div>`;
}

function listApplicationsMini(applications) {
  if (!applications.length) {
    return '<p class="muted small">No hay postulaciones para mostrar.</p>';
  }
  return `<div class="list">${applications
    .map(
      (application) => `
      <div class="list-item">
        <div class="list-item-main">
          <strong>${esc(application.studentName)}</strong>
          <span>${esc(application.offerTitle)} · C.I. ${esc(application.ci)}</span>
        </div>
        ${statusBadge(application.status, 'application')}
      </div>`,
    )
    .join('')}</div>`;
}

function applicationsTable(applications) {
  if (!applications.length) {
    return '<p class="muted small">No hay postulaciones registradas.</p>';
  }
  return `
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Estudiante</th><th>Oferta</th><th>Estado</th><th>Fecha</th></tr></thead>
        <tbody>
          ${applications
            .map(
              (application) => `
            <tr>
              <td><span class="cell-title">${esc(application.studentName)}</span><span class="cell-sub">C.I. ${esc(application.ci)}</span></td>
              <td><span class="cell-title">${esc(application.offerTitle)}</span><span class="cell-sub">${esc(application.companyName)}</span></td>
              <td>${statusBadge(application.status, 'application')}</td>
              <td>${formatDate(application.createdAt)}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

function dashboardSections(data) {
  if (state.me.role === 'coordinador') {
    return `
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div><h3>Ofertas pendientes de validación</h3><p>Verifica la pertinencia y las horas antes de publicar.</p></div>
            <span class="chip chip-accent">${data.pendingOffers?.length || 0}</span>
          </div>
          ${listPendingOffers(data.pendingOffers || [])}
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h3>Pasantías en curso</h3><p>Avance de horas y tutores asignados.</p></div>
            <span class="chip chip-blue">${data.activeInternships?.length || 0}</span>
          </div>
          ${listInternshipsMini(data.activeInternships || [])}
        </section>
      </div>
      <section class="panel">
        <div class="panel-head">
          <div><h3>Postulaciones recientes</h3><p>Últimos movimientos registrados en el proceso.</p></div>
          <a class="btn btn-secondary btn-sm" href="#/applications">Ver todas</a>
        </div>
        ${applicationsTable(data.recentApplications || [])}
      </section>`;
  }

  if (state.me.role === 'empresa') {
    return `
      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div><h3>Postulaciones por atender</h3><p>Evalúa a los candidatos y preselecciona.</p></div>
            <a class="btn btn-secondary btn-sm" href="#/applications">Gestionar</a>
          </div>
          ${listApplicationsMini(data.pendingApplications || [])}
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h3>Pasantes activos</h3><p>Horas acreditadas y avance de cada pasantía.</p></div>
            <a class="btn btn-secondary btn-sm" href="#/internships">Ver pasantes</a>
          </div>
          ${listInternshipsMini(data.activeInternships || [])}
        </section>
      </div>`;
  }

  if (state.me.role === 'estudiante') {
    const internship = data.internship;
    return `
      ${
        internship
          ? `<section class="panel">
              <div class="panel-head">
                <div><h3>Mi pasantía</h3><p>${esc(internship.offerTitle)} · ${esc(internship.companyName)}</p></div>
                ${statusBadge(internship.status, 'internship')}
              </div>
              <div class="meta-line" style="margin-bottom: 12px">
                <span><strong>Período:</strong> ${formatDate(internship.startDate)} al ${formatDate(internship.endDate)}</span>
                <span><strong>Estado:</strong> ${esc(STATUS_LABELS.internship[internship.status])}</span>
              </div>
              ${progressBlock(
                internship.totalHours > 0
                  ? (internship.validatedHours / internship.totalHours) * 100
                  : 0,
                internship.validatedHours,
                internship.totalHours,
              )}
              <div class="form-actions" style="justify-content: flex-start; margin-top: 14px">
                <button type="button" class="btn btn-primary btn-sm" data-action="view-internship" data-id="${internship.id}">Abrir seguimiento</button>
              </div>
            </section>`
          : '<div class="alert alert-info">Aún no tienes una pasantía formalizada. Explora las ofertas publicadas y envía tu postulación.</div>'
      }
      <div class="grid-2" style="margin-top: 18px">
        <section class="panel">
          <div class="panel-head">
            <div><h3>Oportunidades recomendadas</h3><p>Ofertas publicadas recientemente.</p></div>
            <a class="btn btn-secondary btn-sm" href="#/offers">Ver todas</a>
          </div>
          ${
            (data.offers || [])
              .map(
                (offer) => `
              <div class="list-item">
                <div class="list-item-main">
                  <strong>${esc(offer.title)}</strong>
                  <span>${esc(offer.companyName)} · ${formatNumber(offer.totalHours)} h</span>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" data-action="view-offer" data-id="${offer.id}">Detalle</button>
              </div>`,
              )
              .join('') || '<p class="muted small">No hay ofertas publicadas por ahora.</p>'
          }
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h3>Mis postulaciones recientes</h3><p>Estado del proceso.</p></div>
            <a class="btn btn-secondary btn-sm" href="#/applications">Ver todas</a>
          </div>
          ${listApplicationsMini(data.applications || [])}
        </section>
      </div>`;
  }

  return `
    <section class="panel">
      <div class="panel-head">
        <div><h3>Pasantías asignadas</h3><p>Registra horas y evaluaciones desde el detalle.</p></div>
        <a class="btn btn-secondary btn-sm" href="#/internships">Ver todas</a>
      </div>
      ${listInternshipsMini(data.internships || [])}
    </section>`;
}

export async function buildDashboard() {
  const data = await api('/reports/dashboard');
  const dateText = new Intl.DateTimeFormat('es-VE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return `
    ${pageHead(
      roleLabel(state.me.role),
      `Hola, ${firstName(state.me.fullName)}`,
      ROLE_HOME_SUBTITLES[state.me.role],
      `<span class="chip">${esc(dateText)}</span>`,
    )}
    <div class="stats-grid">${dashboardCards(data.stats || {})}</div>
    ${dashboardSections(data)}`;
}