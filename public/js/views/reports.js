import { api } from '../api.js';
import {
  STATUS_LABELS,
  esc,
  formatDate,
  formatNumber,
  pageHead,
  progressBlock,
  statCard,
  statusBadge,
} from '../ui.js';

function areaBars(rows) {
  if (!rows.length) return '<p class="muted small">Sin datos por área.</p>';
  const max = Math.max(...rows.map((row) => Number(row.count)), 1);
  return `<div class="bar-list">${rows
    .map(
      (row) => `
      <div class="bar-row">
        <span class="bar-label">${esc(row.area)}</span>
        <div class="bar-track"><div class="bar-fill" style="width: ${(Number(row.count) / max) * 100}%"></div></div>
        <span class="bar-value">${formatNumber(row.count)}</span>
      </div>`,
    )
    .join('')}</div>`;
}

function offersTable(offers) {
  if (!offers.length) return '<p class="muted small">No hay ofertas registradas.</p>';
  return `
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Oferta</th><th>Empresa</th><th>Estado</th><th>Horas</th><th>Postulaciones</th><th>Aceptados</th><th>Registro</th></tr></thead>
        <tbody>
          ${offers
            .map(
              (offer) => `
            <tr>
              <td><span class="cell-title">${esc(offer.title)}</span></td>
              <td>${esc(offer.companyName)}</td>
              <td>${statusBadge(offer.status, 'offer')}</td>
              <td>${formatNumber(offer.totalHours)} h</td>
              <td>${formatNumber(offer.applications)}</td>
              <td>${formatNumber(offer.accepted)}</td>
              <td>${formatDate(offer.createdAt)}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

function internshipTable(internships) {
  if (!internships.length) return '<p class="muted small">No hay pasantías registradas.</p>';
  return `
    <div class="table-wrap">
      <table class="table" style="min-width: 760px">
        <thead><tr><th>Estudiante</th><th>Empresa</th><th>Estado</th><th>Avance</th><th>Promedio</th><th>Período</th></tr></thead>
        <tbody>
          ${internships
            .map(
              (internship) => `
            <tr>
              <td><span class="cell-title">${esc(internship.studentName)}</span><span class="cell-sub">C.I. ${esc(internship.ci)}</span></td>
              <td><span class="cell-title">${esc(internship.companyName)}</span><span class="cell-sub">${esc(internship.offerTitle)}</span></td>
              <td>${statusBadge(internship.status, 'internship')}</td>
              <td>${progressBlock(internship.progress, internship.validatedHours, internship.totalHours)}</td>
              <td>${internship.averageScore !== null ? `${esc(internship.averageScore)}/20` : '—'}</td>
              <td><span class="cell-sub">${formatDate(internship.startDate)}</span><span class="cell-sub">${formatDate(internship.endDate)}</span></td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

function companiesOffersTable(rows) {
  if (!rows.length) return '<p class="muted small">Sin datos por empresa.</p>';
  return `
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Empresa</th><th>Ofertas</th><th>Postulaciones</th><th>Aceptados</th></tr></thead>
        <tbody>
          ${rows
            .map(
              (row) => `
            <tr>
              <td>${esc(row.company)}</td>
              <td>${formatNumber(row.offers)}</td>
              <td>${formatNumber(row.applications)}</td>
              <td>${formatNumber(row.accepted)}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

export async function buildReports() {
  const [offersReport, internshipsReport] = await Promise.all([
    api('/reports/offers'),
    api('/reports/internships'),
  ]);
  const offerSummary = offersReport.summary;
  const internshipSummary = internshipsReport.summary;

  const offersByStatus = offersReport.byStatus
    .map(
      (row) =>
        `<span class="chip">${esc(STATUS_LABELS.offer[row.status] || row.status)}: ${formatNumber(row.count)}</span>`,
    )
    .join(' ');

  return `
    ${pageHead(
      'Indicadores',
      'Reportes e indicadores',
      'Resumen de ofertas, postulaciones, horas y culminación de pasantías.',
      `<a class="btn btn-secondary" href="/api/reports/internships/export.csv" target="_blank" rel="noopener">Exportar pasantías (CSV)</a>`,
    )}

    <div class="stats-grid">
      ${statCard('Ofertas', offerSummary.total, `${offerSummary.published} publicadas`, '')}
      ${statCard('Postulaciones', offerSummary.applications, `${offerSummary.accepted} aceptadas`, '')}
      ${statCard('Pasantías', internshipSummary.total, `${internshipSummary.active} en curso`, '')}
      ${statCard('Horas validadas', internshipSummary.validatedHours, `${internshipSummary.completionRate}% de avance global`, 'success')}
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head">
          <div><h3>Ofertas por estado</h3><p>Distribución del proceso de validación.</p></div>
        </div>
        <div class="meta-line">${offersByStatus || '<span class="muted small">Sin ofertas.</span>'}</div>
        <div class="section-title">Ofertas por área</div>
        ${areaBars(offersReport.byArea)}
      </section>
      <section class="panel">
        <div class="panel-head">
          <div><h3>Resumen de pasantías</h3><p>Estado general del seguimiento.</p></div>
        </div>
        <div class="detail-grid">
          <div class="detail-box"><dt>Finalizadas</dt><dd>${formatNumber(internshipSummary.finished)}</dd></div>
          <div class="detail-box"><dt>Canceladas</dt><dd>${formatNumber(internshipSummary.cancelled)}</dd></div>
          <div class="detail-box"><dt>Estudiantes</dt><dd>${formatNumber(internshipSummary.students)}</dd></div>
          <div class="detail-box"><dt>Empresas</dt><dd>${formatNumber(internshipSummary.companies)}</dd></div>
          <div class="detail-box"><dt>Promedio general</dt><dd>${internshipSummary.averageScore !== null ? `${esc(internshipSummary.averageScore)}/20` : '—'}</dd></div>
          <div class="detail-box"><dt>Horas totales</dt><dd>${formatNumber(internshipSummary.totalHours)} h</dd></div>
        </div>
      </section>
    </div>

    ${
      offersReport.byCompany.length
        ? `<section class="panel" style="margin-top: 18px">
            <div class="panel-head"><div><h3>Ofertas por empresa</h3><p>Empresas con mayor actividad en el proceso.</p></div></div>
            ${companiesOffersTable(offersReport.byCompany)}
          </section>`
        : ''
    }

    <section class="panel" style="margin-top: 18px">
      <div class="panel-head"><div><h3>Ofertas registradas</h3><p>Detalle de las últimas 100 ofertas.</p></div></div>
      ${offersTable(offersReport.offers)}
    </section>

    <section class="panel" style="margin-top: 18px">
      <div class="panel-head"><div><h3>Pasantías en seguimiento</h3><p>Horas, evaluaciones y período de cada pasantía.</p></div></div>
      ${internshipTable(internshipsReport.internships)}
    </section>`;
}