import { api } from '../api.js';
import { state } from '../state.js';
import {
  INTERNSHIP_STATUS_OPTIONS,
  STATUS_LABELS,
  emptyState,
  esc,
  formatDate,
  formatDateTime,
  formatNumber,
  openDocumentModal,
  openModal,
  options,
  pageHead,
  progressBlock,
  queryString,
  statusBadge,
  todayIso,
} from '../ui.js';

function internshipRow(internship) {
  return `
    <tr>
      <td>
        <span class="cell-title">${esc(internship.studentName)}</span>
        <span class="cell-sub">C.I. ${esc(internship.ci)} · ${esc(internship.career || '')}</span>
      </td>
      <td>
        <span class="cell-title">${esc(internship.offerTitle)}</span>
        <span class="cell-sub">${esc(internship.companyName)}</span>
      </td>
      <td>
        <span class="cell-sub">Académico: ${esc(internship.academicTutorName || 'Sin asignar')}</span>
        <span class="cell-sub">Empresarial: ${esc(internship.businessTutorName || 'Sin asignar')}</span>
      </td>
      <td>${progressBlock(internship.progress, internship.validatedHours, internship.totalHours)}</td>
      <td>${statusBadge(internship.status, 'internship')}</td>
      <td>
        <div class="row-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-action="view-internship" data-id="${internship.id}">Abrir</button>
        </div>
      </td>
    </tr>`;
}

export async function buildInternships() {
  const internships = await api(`/internships${queryString(state.internshipFilters)}`);
  const isStudent = state.me.role === 'estudiante';

  return `
    ${pageHead(
      'Seguimiento',
      isStudent ? 'Mi pasantía' : 'Pasantías y pasantes',
      isStudent
        ? 'Registra tus horas, revisa sus validaciones y consulta tus evaluaciones.'
        : 'Controla horas validadas, evaluaciones de tutores y la culminación de cada pasantía.',
      '',
    )}
    <form class="toolbar" data-form="internship-filters">
      <div class="field grow">
        <label for="internship-search">Buscar</label>
        <input id="internship-search" class="input" name="q" value="${esc(state.internshipFilters.q)}" placeholder="Estudiante, cédula, oferta o empresa" />
      </div>
      <div class="field">
        <label for="internship-status">Estado</label>
        <select id="internship-status" class="select" name="status">
          <option value="">Todos</option>
          ${options(INTERNSHIP_STATUS_OPTIONS, state.internshipFilters.status, (value) => STATUS_LABELS.internship[value])}
        </select>
      </div>
      <div class="field"><button type="submit" class="btn btn-secondary">Filtrar</button></div>
      <div class="field"><button type="button" class="btn btn-ghost" data-action="clear-internship-filters">Limpiar</button></div>
    </form>
    ${
      internships.length
        ? `<div class="panel" style="padding: 0">
            <div class="table-wrap" style="border: 0">
              <table class="table">
                <thead>
                  <tr>
                    <th>Estudiante</th>
                    <th>Oferta / Empresa</th>
                    <th>Tutores</th>
                    <th>Avance de horas</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${internships.map((internship) => internshipRow(internship)).join('')}
                </tbody>
              </table>
            </div>
          </div>`
        : emptyState(
            'No hay pasantías registradas',
            isStudent
              ? 'Cuando la coordinación apruebe tu postulación, tu pasantía aparecerá aquí.'
              : 'Las pasantías formalizadas aparecerán en este módulo.',
            isStudent ? '<a class="btn btn-primary" href="#/offers">Ver ofertas</a>' : '',
          )
    }`;
}

function evaluationCard(evaluation) {
  const role =
    evaluation.evaluatorRole === 'tutor_academico' ? 'Tutor académico' : 'Tutor empresarial';
  return `
    <div class="evaluation-card">
      <div class="panel-head" style="margin-bottom: 6px">
        <div>
          <strong class="small">${esc(role)}</strong>
          <p class="cell-sub">${esc(evaluation.evaluatorName)} · ${formatDateTime(evaluation.createdAt)}</p>
        </div>
        <span class="evaluation-score">${esc(evaluation.score)}<small>/20</small></span>
      </div>
      <p class="muted small">${esc(evaluation.comments)}</p>
    </div>`;
}

function hourLogsTable(data) {
  if (!data.hours.length) {
    return '<p class="muted small">Aún no hay horas registradas.</p>';
  }
  return `
    <div class="table-wrap">
      <table class="table" style="min-width: 620px">
        <thead><tr><th>Fecha</th><th>Horas</th><th>Actividad</th><th>Estado</th><th>Validación</th><th>Acciones</th></tr></thead>
        <tbody>
          ${data.hours
            .map(
              (log) => `
            <tr>
              <td>${formatDate(log.logDate)}</td>
              <td>${formatNumber(log.hours)}</td>
              <td><span class="cell-title">${esc(log.description)}</span>${log.notes ? `<span class="cell-sub">${esc(log.notes)}</span>` : ''}</td>
              <td>${statusBadge(log.status, 'hour')}</td>
              <td>${log.validatedByName ? `${esc(log.validatedByName)}<span class="cell-sub">${formatDateTime(log.validatedAt)}</span>` : '<span class="cell-sub">Sin revisar</span>'}</td>
              <td>
                <div class="row-actions">
                  ${
                    data.permissions.canValidateHours && log.status === 'pendiente'
                      ? `<button type="button" class="btn btn-success-soft btn-sm" data-action="review-hour" data-id="${data.id}" data-log="${log.id}" data-status="validada">Validar</button>
                         <button type="button" class="btn btn-danger-soft btn-sm" data-action="review-hour" data-id="${data.id}" data-log="${log.id}" data-status="rechazada">Rechazar</button>`
                      : ''
                  }
                </div>
              </td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

function evaluationsSection(data) {
  const ownRole =
    state.me.role === 'tutor_academico'
      ? 'tutor_academico'
      : state.me.role === 'tutor_empresarial'
        ? 'tutor_empresarial'
        : null;
  const ownEvaluation = ownRole
    ? data.evaluations.find((evaluation) => evaluation.evaluatorRole === ownRole)
    : null;
  const form =
    data.permissions.canEvaluate && ownRole
      ? `
        <form data-form="save-evaluation" data-id="${data.id}">
          <div class="form-grid">
            <div class="field">
              <label for="evaluation-score">Calificación (0 a 20)</label>
              <input id="evaluation-score" class="input" type="number" name="score" min="0" max="20" step="0.01" value="${ownEvaluation ? esc(ownEvaluation.score) : ''}" required />
            </div>
            <div class="field full">
              <label for="evaluation-comments">Comentarios</label>
              <textarea id="evaluation-comments" class="textarea" name="comments" required minlength="10" placeholder="Describe el desempeño del pasante.">${esc(ownEvaluation?.comments || '')}</textarea>
            </div>
            <div class="form-actions full">
              <button type="submit" class="btn btn-primary">${ownEvaluation ? 'Actualizar evaluación' : 'Registrar evaluación'}</button>
            </div>
          </div>
        </form>`
      : '';

  return `
    ${
      data.evaluations.length
        ? `<div class="stack">${data.evaluations.map((evaluation) => evaluationCard(evaluation)).join('')}</div>`
        : '<p class="muted small">Aún no hay evaluaciones registradas.</p>'
    }
    ${form}`;
}

function permissionButtons(data) {
  const permissions = data.permissions;
  let html = '';
  if (data.acceptanceLetter) {
    html += `<button type="button" class="btn btn-secondary btn-sm" data-action="view-letter" data-id="${data.id}">Ver carta de aceptación</button>`;
  }
  if (permissions.canReassignTutors) {
    html += `<button type="button" class="btn btn-secondary btn-sm" data-action="reassign-tutors" data-id="${data.id}">Reasignar tutores</button>`;
  }
  if (permissions.canCancel) {
    html += `<button type="button" class="btn btn-danger-soft btn-sm" data-action="cancel-internship" data-id="${data.id}">Cancelar pasantía</button>`;
  }
  if (permissions.canFinalize) {
    html += `<button type="button" class="btn btn-primary btn-sm" data-action="finalize-internship" data-id="${data.id}">Finalizar pasantía</button>`;
  }
  if (permissions.canPrintCertificate) {
    html += `<button type="button" class="btn btn-accent btn-sm" data-action="view-certificate" data-id="${data.id}">Ver constancia</button>`;
  }
  return html ? `<div class="page-actions">${html}</div>` : '';
}

export async function openInternshipDetail(internshipId) {
  const data = await api(`/internships/${internshipId}`);
  const permissions = data.permissions;
  const checklist = [
    {
      label: `Cumplimiento del 100% de horas (${formatNumber(data.validatedHours)}/${formatNumber(data.totalHours)})`,
      done: Number(data.validatedHours) >= Number(data.totalHours),
    },
    {
      label: 'Evaluación del tutor académico',
      done: permissions.evaluatedRoles.includes('tutor_academico'),
    },
    {
      label: 'Evaluación del tutor empresarial',
      done: permissions.evaluatedRoles.includes('tutor_empresarial'),
    },
    {
      label: 'Doble validación empresa + coordinación',
      done: data.companyApproved && data.coordinatorApproved,
    },
  ];

  const events = (data.events || [])
    .map(
      (event) => `
      <div class="timeline-item">
        <strong>${esc(event.note || `${event.fromStatus || ''} → ${event.toStatus || ''}`)}</strong>
        <span>${formatDateTime(event.createdAt)} · ${esc(event.actorName || 'Sistema')}</span>
      </div>`,
    )
    .join('');

  const hoursForm = permissions.canLogHours
    ? `
      <form class="panel" style="margin-bottom: 14px" data-form="add-hours" data-id="${data.id}">
        <div class="panel-head" style="margin-bottom: 8px"><div><h3>Registrar horas</h3><p>El tutor empresarial validará cada registro.</p></div></div>
        <div class="inline-form">
          <div class="field">
            <label for="hour-date">Fecha</label>
            <input id="hour-date" class="input" type="date" name="logDate" value="${todayIso()}" min="${esc(data.startDate)}" max="${todayIso()}" required />
          </div>
          <div class="field">
            <label for="hour-amount">Horas</label>
            <input id="hour-amount" class="input" type="number" name="hours" min="0.5" max="12" step="0.5" required />
          </div>
          <div class="field">
            <label for="hour-description">Actividad realizada</label>
            <input id="hour-description" class="input" name="description" required minlength="5" placeholder="Describe brevemente la actividad" />
          </div>
          <button type="submit" class="btn btn-primary">Registrar</button>
        </div>
      </form>`
    : '';

  openModal({
    title: `Pasantía de ${data.studentName}`,
    subtitle: `${data.offerTitle} · ${data.companyName}`,
    size: 'modal-lg',
    body: `
      <div class="meta-line" style="margin-bottom: 10px">
        ${statusBadge(data.status, 'internship')}
        <span class="chip">${esc(data.modality || '')}</span>
        <span class="chip">C.I. ${esc(data.ci)}</span>
        <span class="chip">${esc(data.career || '')}</span>
      </div>
      <div class="detail-grid">
        <div class="detail-box"><dt>Período</dt><dd>${formatDate(data.startDate)} al ${formatDate(data.endDate)}</dd></div>
        <div class="detail-box"><dt>Horas</dt><dd>${formatNumber(data.validatedHours)} / ${formatNumber(data.totalHours)}</dd></div>
        <div class="detail-box"><dt>Promedio</dt><dd>${data.averageScore !== null ? `${data.averageScore}/20` : 'Sin evaluaciones'}</dd></div>
        <div class="detail-box"><dt>Tutor académico</dt><dd>${esc(data.academicTutorName || 'Sin asignar')}</dd></div>
        <div class="detail-box"><dt>Tutor empresarial</dt><dd>${esc(data.businessTutorName || 'Sin asignar')}</dd></div>
        <div class="detail-box"><dt>Doble validación</dt><dd>${data.companyApproved && data.coordinatorApproved ? 'Completada' : 'Pendiente'}</dd></div>
      </div>
      ${progressBlock(data.progress, data.validatedHours, data.totalHours)}
      ${permissionButtons(data)}

      <div class="section-title">Registro de horas</div>
      ${hoursForm}
      ${hourLogsTable({ ...data, permissions })}

      <div class="section-title">Evaluaciones</div>
      ${evaluationsSection(data)}

      <div class="section-title">Condiciones de culminación</div>
      <ul class="checklist">
        ${checklist
          .map(
            (item) =>
              `<li class="${item.done ? 'done' : ''}"><span class="mark">${item.done ? '✓' : '!'}</span><span>${esc(item.label)}</span></li>`,
          )
          .join('')}
      </ul>

      ${
        events
          ? `<div class="section-title">Trazabilidad del proceso</div><div class="timeline">${events}</div>`
          : ''
      }

      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cerrar</button>
      </div>`,
  });
}

export function openReviewHour(internshipId, logId, status) {
  const validating = status === 'validada';
  openModal({
    title: validating ? 'Validar horas' : 'Rechazar registro de horas',
    subtitle: validating ? 'Confirma que la actividad fue realizada.' : 'Indica el motivo del rechazo.',
    size: 'modal-sm',
    body: `
      <form data-form="review-hour" data-id="${internshipId}" data-log="${logId}">
        <input type="hidden" name="status" value="${esc(status)}" />
        <div class="field">
          <label for="review-notes">Observaciones (opcional)</label>
          <textarea id="review-notes" class="textarea" name="notes" placeholder="Observaciones para el estudiante."></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn ${validating ? 'btn-primary' : 'btn-danger'}">${validating ? 'Validar horas' : 'Rechazar registro'}</button>
        </div>
      </form>`,
  });
}

export function openFinalizeInternship(internshipId) {
  openModal({
    title: 'Finalizar pasantía',
    subtitle: 'Se generará la constancia de culminación.',
    size: 'modal-sm',
    body: `
      <form data-form="finalize-internship" data-id="${internshipId}">
        <div class="alert alert-info">
          Se verificará que el estudiante haya cumplido el 100% de las horas y que ambos tutores hayan registrado su evaluación.
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn btn-primary">Finalizar y emitir constancia</button>
        </div>
      </form>`,
  });
}

export function openCancelInternship(internshipId) {
  openModal({
    title: 'Cancelar pasantía',
    subtitle: 'Esta acción quedará registrada en la trazabilidad.',
    size: 'modal-sm',
    body: `
      <form data-form="cancel-internship" data-id="${internshipId}">
        <div class="field">
          <label for="cancel-reason">Motivo de la cancelación</label>
          <textarea id="cancel-reason" class="textarea" name="reason" required placeholder="Explica el motivo de la cancelación."></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Volver</button>
          <button type="submit" class="btn btn-danger">Cancelar pasantía</button>
        </div>
      </form>`,
  });
}

export async function openReassignTutors(internshipId) {
  const data = await api(`/internships/${internshipId}`);
  const [academicUsers, businessTutors] = await Promise.all([
    api('/users?role=tutor_academico'),
    api(`/companies/${data.companyId}/tutors`),
  ]);
  const academicOptions = academicUsers.filter((user) => user.active && user.academicTutorId);
  const businessOptions = businessTutors.filter((tutor) => tutor.active);

  openModal({
    title: 'Reasignar tutores',
    subtitle: `${data.studentName} · ${data.companyName}`,
    body: `
      <form data-form="reassign-tutors" data-id="${internshipId}">
        <div class="form-grid">
          <div class="field full">
            <label for="reassign-academic">Tutor académico</label>
            <select id="reassign-academic" class="select" name="academicTutorId" required>
              ${academicOptions
                .map(
                  (user) =>
                    `<option value="${user.academicTutorId}" ${user.academicTutorId === data.academicTutorId ? 'selected' : ''}>${esc(user.fullName)}</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="field full">
            <label for="reassign-business">Tutor empresarial</label>
            <select id="reassign-business" class="select" name="businessTutorId" required>
              ${businessOptions
                .map(
                  (tutor) =>
                    `<option value="${tutor.id}" ${tutor.id === data.businessTutorId ? 'selected' : ''}>${esc(tutor.fullName)}</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar tutores</button>
          </div>
        </div>
      </form>`,
  });
}

export async function openAcceptanceLetter(internshipId) {
  const data = await api(`/internships/${internshipId}`);
  if (!data.acceptanceLetter) {
    openModal({
      title: 'Carta de aceptación',
      subtitle: 'Documento no disponible',
      size: 'modal-sm',
      body: '<p class="muted small">La carta de aceptación aún no ha sido generada.</p>',
    });
    return;
  }
  openDocumentModal(
    'Carta de aceptación',
    `${data.studentName} · ${data.offerTitle}`,
    data.acceptanceLetter,
  );
}

export async function openCertificate(internshipId) {
  const data = await api(`/internships/${internshipId}/certificate`);
  openDocumentModal(
    'Constancia de culminación',
    'Documento académico generado por el sistema',
    data.html,
  );
}