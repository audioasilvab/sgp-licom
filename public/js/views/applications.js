import { api } from '../api.js';
import { state } from '../state.js';
import {
  APPLICATION_STATUS_OPTIONS,
  STATUS_LABELS,
  addDaysIso,
  emptyState,
  esc,
  formatDate,
  formatNumber,
  openModal,
  options,
  pageHead,
  queryString,
  statusBadge,
} from '../ui.js';

function applicationRow(application, isStudent, isCoordinator) {
  const activeStatuses = ['postulada', 'en_revision', 'preseleccionada'];
  let actions = `<button type="button" class="btn btn-ghost btn-sm" data-action="view-application-letter" data-id="${application.id}">Ver carta</button>`;

  if (isStudent) {
    if (activeStatuses.includes(application.status)) {
      actions += `<button type="button" class="btn btn-danger-soft btn-sm" data-action="withdraw-application" data-id="${application.id}" data-title="${esc(application.offerTitle)}">Retirar</button>`;
    }
    if (application.internshipId) {
      actions += `<button type="button" class="btn btn-primary btn-sm" data-action="view-internship" data-id="${application.internshipId}">Pasantía</button>`;
    }
  } else {
    if (activeStatuses.includes(application.status)) {
      actions += `<button type="button" class="btn btn-secondary btn-sm" data-action="decide-application" data-id="${application.id}">Gestionar</button>`;
    }
    if (isCoordinator && application.status === 'preseleccionada') {
      actions += `<button type="button" class="btn btn-primary btn-sm" data-action="approve-application" data-id="${application.id}">Aprobar pasantía</button>`;
    }
  }

  return `
    <tr>
      <td>
        <span class="cell-title">${esc(application.studentName)}</span>
        <span class="cell-sub">C.I. ${esc(application.ci)} · ${esc(application.career || '')}</span>
      </td>
      <td>
        <span class="cell-title">${esc(application.offerTitle)}</span>
        <span class="cell-sub">${esc(application.companyName)}</span>
      </td>
      <td>
        ${statusBadge(application.status, 'application')}
        ${application.decisionNotes ? `<span class="cell-sub">${esc(application.decisionNotes)}</span>` : ''}
      </td>
      <td>${formatDate(application.createdAt)}</td>
      <td><div class="row-actions">${actions}</div></td>
    </tr>`;
}

export async function buildApplications() {
  const filters = { ...state.applicationFilters };
  const offerId = state.params.get('offerId');
  if (offerId) filters.offerId = offerId;
  const applications = await api(`/applications${queryString(filters)}`);
  const isStudent = state.me.role === 'estudiante';
  const isCoordinator = state.me.role === 'coordinador';

  return `
    ${pageHead(
      'Trazabilidad',
      isStudent ? 'Mis postulaciones' : 'Gestión de postulaciones',
      isStudent
        ? 'Consulta el estado de cada postulación y retira las que ya no desees mantener.'
        : 'Evalúa candidatos, documenta decisiones y formaliza la pasantía con doble validación.',
      '',
    )}
    <form class="toolbar" data-form="application-filters">
      <div class="field grow">
        <label for="application-search">Buscar</label>
        <input id="application-search" class="input" name="q" value="${esc(state.applicationFilters.q)}" placeholder="Estudiante, cédula u oferta" />
      </div>
      <div class="field">
        <label for="application-status">Estado</label>
        <select id="application-status" class="select" name="status">
          <option value="">Todos</option>
          ${options(APPLICATION_STATUS_OPTIONS, state.applicationFilters.status, (value) => STATUS_LABELS.application[value])}
        </select>
      </div>
      <div class="field"><button type="submit" class="btn btn-secondary">Filtrar</button></div>
      <div class="field"><button type="button" class="btn btn-ghost" data-action="clear-application-filters">Limpiar</button></div>
    </form>
    ${
      applications.length
        ? `<div class="panel" style="padding: 0">
            <div class="table-wrap" style="border: 0">
              <table class="table">
                <thead>
                  <tr>
                    <th>Estudiante</th>
                    <th>Oferta / Empresa</th>
                    <th>Estado</th>
                    <th>Postulada</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${applications
                    .map((application) => applicationRow(application, isStudent, isCoordinator))
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>`
        : emptyState(
            isStudent ? 'Aún no tienes postulaciones' : 'No hay postulaciones registradas',
            isStudent
              ? 'Explora las ofertas publicadas y envía tu primera postulación.'
              : 'Las postulaciones de los estudiantes aparecerán aquí cuando se publiquen ofertas.',
            isStudent ? '<a class="btn btn-primary" href="#/offers">Ver ofertas</a>' : '',
          )
    }`;
}

export async function openApplicationLetter(applicationId) {
  const application = await api(`/applications/${applicationId}`);
  openModal({
    title: 'Carta de postulación',
    subtitle: `${application.studentName} · ${application.offerTitle}`,
    body: `
      <div class="meta-line">
        ${statusBadge(application.status, 'application')}
        <span class="chip">C.I. ${esc(application.ci)}</span>
        <span class="chip">${formatDate(application.createdAt)}</span>
      </div>
      <p class="muted" style="white-space: pre-line; margin-top: 14px">${esc(application.coverLetter)}</p>
      ${
        application.decisionNotes
          ? `<div class="alert alert-info" style="margin-top: 14px">Observación de la empresa: ${esc(application.decisionNotes)}</div>`
          : ''
      }
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cerrar</button>
      </div>`,
  });
}

export async function openDecisionApplication(applicationId) {
  const application = await api(`/applications/${applicationId}`);
  openModal({
    title: 'Gestionar postulación',
    subtitle: `${application.studentName} · ${application.offerTitle}`,
    body: `
      <div class="meta-line" style="margin-bottom: 12px">
        ${statusBadge(application.status, 'application')}
        <span class="chip">C.I. ${esc(application.ci)}</span>
        <span class="chip">${esc(application.companyName)}</span>
      </div>
      <form data-form="decision-application" data-id="${applicationId}">
        <div class="form-grid">
          <div class="field full">
            <label for="decision-status">Nuevo estado</label>
            <select id="decision-status" class="select" name="status">
              <option value="en_revision" ${application.status === 'en_revision' ? 'selected' : ''}>En revisión</option>
              <option value="preseleccionada" ${application.status === 'preseleccionada' ? 'selected' : ''}>Preseleccionada (pasa a coordinación)</option>
              <option value="rechazada">Rechazada</option>
            </select>
          </div>
          <div class="field full">
            <label for="decision-notes">Observaciones</label>
            <textarea id="decision-notes" class="textarea" name="notes" placeholder="Documenta la decisión de la empresa.">${esc(application.decisionNotes || '')}</textarea>
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar decisión</button>
          </div>
        </div>
      </form>`,
  });
}

export async function openApproveApplication(applicationId) {
  const application = await api(`/applications/${applicationId}`);
  const [academicUsers, businessTutors] = await Promise.all([
    api('/users?role=tutor_academico'),
    api(`/companies/${application.companyId}/tutors`),
  ]);
  const academicOptions = academicUsers.filter((user) => user.active && user.academicTutorId);
  const businessOptions = businessTutors.filter((tutor) => tutor.active);
  const ready = academicOptions.length && businessOptions.length;

  openModal({
    title: 'Aprobar y formalizar pasantía',
    subtitle: `${application.studentName} · ${application.offerTitle}`,
    size: 'modal-lg',
    body: `
      <div class="alert alert-info">
        La empresa ya preseleccionó al candidato. Al aprobar se completa la doble validación y se genera la carta de aceptación.
      </div>
      <div class="detail-grid">
        <div class="detail-box"><dt>Empresa</dt><dd>${esc(application.companyName)}</dd></div>
        <div class="detail-box"><dt>Carga horaria</dt><dd>${formatNumber(application.offerTotalHours)} h</dd></div>
        <div class="detail-box"><dt>Cédula</dt><dd>${esc(application.ci)}</dd></div>
      </div>
      ${
        ready
          ? ''
          : '<div class="alert alert-warning">Debes registrar al menos un tutor académico y un tutor empresarial activo de la empresa antes de aprobar.</div>'
      }
      <form data-form="approve-application" data-id="${applicationId}">
        <div class="form-grid">
          <div class="field full">
            <label for="approve-academic">Tutor académico</label>
            <select id="approve-academic" class="select" name="academicTutorId" required>
              <option value="">Selecciona un tutor académico</option>
              ${academicOptions
                .map(
                  (user) =>
                    `<option value="${user.academicTutorId}">${esc(user.fullName)}${
                      user.department ? ` — ${esc(user.department)}` : ''
                    }</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="field full">
            <label for="approve-business">Tutor empresarial</label>
            <select id="approve-business" class="select" name="businessTutorId" required>
              <option value="">Selecciona un tutor empresarial</option>
              ${businessOptions
                .map(
                  (tutor) =>
                    `<option value="${tutor.id}">${esc(tutor.fullName)}${
                      tutor.position ? ` — ${esc(tutor.position)}` : ''
                    }</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="approve-start">Inicio</label>
            <input id="approve-start" class="input" type="date" name="startDate" value="${esc(
              application.offerStartDate || addDaysIso(7),
            )}" required />
          </div>
          <div class="field">
            <label for="approve-end">Culminación</label>
            <input id="approve-end" class="input" type="date" name="endDate" value="${esc(
              application.offerEndDate || addDaysIso(98),
            )}" required />
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary" ${ready ? '' : 'disabled'}>Aprobar pasantía</button>
          </div>
        </div>
      </form>`,
  });
}

export function openWithdrawApplication(applicationId, title) {
  openModal({
    title: 'Retirar postulación',
    subtitle: title,
    size: 'modal-sm',
    body: `
      <form data-form="withdraw-application" data-id="${applicationId}">
        <p class="muted small">Si retiras tu postulación, la empresa dejará de evaluarla. Podrás postularte nuevamente a otras ofertas.</p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn btn-danger">Retirar postulación</button>
        </div>
      </form>`,
  });
}