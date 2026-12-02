import { api } from '../api.js';
import { state } from '../state.js';
import {
  OFFER_STATUS_OPTIONS,
  STATUS_LABELS,
  addDaysIso,
  emptyState,
  esc,
  formatDate,
  formatDateTime,
  formatNumber,
  modalityLabel,
  openModal,
  options,
  pageHead,
  queryString,
  statusBadge,
} from '../ui.js';

function offerCard(offer) {
  const isStudent = state.me.role === 'estudiante';
  const isCompany = state.me.role === 'empresa';
  const isCoordinator = state.me.role === 'coordinador';

  let actions = `<button type="button" class="btn btn-secondary btn-sm" data-action="view-offer" data-id="${offer.id}">Ver detalle</button>`;

  if (isStudent && offer.status === 'publicada') {
    if (offer.myApplicationStatus) {
      actions += `<span class="badge badge-${esc(offer.myApplicationStatus)}">Mi postulación: ${esc(
        STATUS_LABELS.application[offer.myApplicationStatus] || offer.myApplicationStatus,
      )}</span>`;
    } else if (Number(offer.filledCount) < Number(offer.slots)) {
      actions += `<button type="button" class="btn btn-primary btn-sm" data-action="apply-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Postularme</button>`;
    } else {
      actions += '<span class="chip chip-accent">Vacantes completas</span>';
    }
  }

  if (isCoordinator) {
    if (offer.status === 'pendiente') {
      actions += `<button type="button" class="btn btn-accent btn-sm" data-action="validate-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Validar</button>`;
    }
    if (offer.status !== 'cerrada') {
      actions += `<button type="button" class="btn btn-ghost btn-sm" data-action="close-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Cerrar</button>`;
    }
  }

  if (isCompany) {
    actions += `<button type="button" class="btn btn-secondary btn-sm" data-action="view-applications" data-id="${offer.id}">Postulaciones (${offer.applicationsCount})</button>`;
    if (offer.status === 'publicada' || offer.status === 'pendiente') {
      actions += `<button type="button" class="btn btn-ghost btn-sm" data-action="close-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Cerrar</button>`;
    }
  }

  return `
    <article class="offer-card">
      <div class="offer-card-top">
        ${statusBadge(offer.status, 'offer')}
        <span class="chip">${esc(modalityLabel(offer.modality))}</span>
      </div>
      <h3>${esc(offer.title)}</h3>
      <p class="offer-company">
        ${esc(offer.companyName)}
        ${offer.companyVerified ? '<span class="chip chip-blue">Empresa verificada</span>' : ''}
      </p>
      <p class="offer-description">${esc(offer.description)}</p>
      <dl class="offer-meta">
        <div><dt>Horas totales</dt><dd>${formatNumber(offer.totalHours)} h</dd></div>
        <div><dt>Carga semanal</dt><dd>${formatNumber(offer.weeklyHours)} h</dd></div>
        <div><dt>Vacantes</dt><dd>${offer.acceptedCount} / ${offer.slots}</dd></div>
        <div><dt>Área</dt><dd>${esc(offer.area || 'Sin área')}</dd></div>
        <div><dt>Inicio</dt><dd>${formatDate(offer.startDate)}</dd></div>
        <div><dt>Culminación</dt><dd>${formatDate(offer.endDate)}</dd></div>
      </dl>
      <div class="offer-card-actions">${actions}</div>
    </article>`;
}

export async function buildOffers() {
  const offers = await api(`/offers${queryString(state.offerFilters)}`);
  const isCoordinator = state.me.role === 'coordinador';
  const isCompany = state.me.role === 'empresa';
  const isStudent = state.me.role === 'estudiante';

  const actions = isCompany
    ? '<button type="button" class="btn btn-primary" data-action="new-offer">Registrar nueva oferta</button>'
    : '';

  return `
    ${pageHead(
      isStudent ? 'Postulaciones' : 'Gestión de ofertas',
      isStudent ? 'Oportunidades disponibles' : 'Ofertas de pasantías',
      isStudent
        ? 'Consulta los requisitos, la modalidad y las horas de cada oferta antes de postularte.'
        : 'Las ofertas son registradas por las empresas y validadas por la coordinación.',
      actions,
    )}
    <form class="toolbar" data-form="offer-filters">
      <div class="field grow">
        <label for="offer-search">Buscar</label>
        <input id="offer-search" class="input" name="q" value="${esc(state.offerFilters.q)}" placeholder="Título, empresa, área o descripción" />
      </div>
      ${
        isCoordinator || isCompany
          ? `<div class="field">
              <label for="offer-status">Estado</label>
              <select id="offer-status" class="select" name="status">
                <option value="">Todos</option>
                ${options(OFFER_STATUS_OPTIONS, state.offerFilters.status, (value) => STATUS_LABELS.offer[value])}
              </select>
            </div>`
          : ''
      }
      <div class="field">
        <label for="offer-modality">Modalidad</label>
        <select id="offer-modality" class="select" name="modality">
          <option value="">Todas</option>
          ${options(['presencial', 'remoto', 'hibrido'], state.offerFilters.modality, modalityLabel)}
        </select>
      </div>
      <div class="field"><button type="submit" class="btn btn-secondary">Filtrar</button></div>
      <div class="field"><button type="button" class="btn btn-ghost" data-action="clear-offer-filters">Limpiar</button></div>
    </form>
    ${
      offers.length
        ? `<div class="offer-grid">${offers.map((offer) => offerCard(offer)).join('')}</div>`
        : emptyState(
            'No hay ofertas que coincidan',
            isStudent
              ? 'Cuando la coordinación publique nuevas ofertas aparecerán aquí.'
              : 'Registra una nueva oferta o ajusta los filtros de búsqueda.',
            isCompany
              ? '<button type="button" class="btn btn-primary" data-action="new-offer">Registrar oferta</button>'
              : '',
          )
    }`;
}

export function openOfferForm() {
  openModal({
    title: 'Registrar nueva oferta',
    subtitle: 'La coordinación validará la pertinencia y las horas antes de publicarla.',
    size: 'modal-lg',
    body: `
      <form data-form="create-offer">
        <div class="form-grid">
          <div class="field full">
            <label for="offer-title">Título de la oferta</label>
            <input id="offer-title" class="input" name="title" required minlength="5" placeholder="Ej. Desarrollador Web Full Stack" />
          </div>
          <div class="field">
            <label for="offer-area">Área</label>
            <input id="offer-area" class="input" name="area" placeholder="Ej. Desarrollo de Software" />
          </div>
          <div class="field">
            <label for="offer-modality-field">Modalidad</label>
            <select id="offer-modality-field" class="select" name="modality">
              ${options(['presencial', 'remoto', 'hibrido'], 'presencial', modalityLabel)}
            </select>
          </div>
          <div class="field">
            <label for="offer-slots">Vacantes</label>
            <input id="offer-slots" class="input" type="number" name="slots" min="1" max="50" value="1" required />
          </div>
          <div class="field">
            <label for="offer-weekly">Horas semanales</label>
            <input id="offer-weekly" class="input" type="number" name="weeklyHours" min="1" max="40" value="20" required />
          </div>
          <div class="field">
            <label for="offer-total">Horas totales</label>
            <input id="offer-total" class="input" type="number" name="totalHours" min="1" max="2000" value="240" required />
          </div>
          <div class="field">
            <label for="offer-start">Fecha de inicio</label>
            <input id="offer-start" class="input" type="date" name="startDate" value="${addDaysIso(7)}" />
          </div>
          <div class="field">
            <label for="offer-end">Fecha de culminación</label>
            <input id="offer-end" class="input" type="date" name="endDate" value="${addDaysIso(98)}" />
          </div>
          <div class="field full">
            <label for="offer-description">Descripción</label>
            <textarea id="offer-description" class="textarea" name="description" required minlength="20" placeholder="Describe las actividades que realizará el pasante."></textarea>
          </div>
          <div class="field full">
            <label for="offer-requirements">Requisitos</label>
            <textarea id="offer-requirements" class="textarea" name="requirements" placeholder="Conocimientos, competencias y condiciones."></textarea>
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Enviar a validación</button>
          </div>
        </div>
      </form>`,
  });
}

export async function openOfferDetail(offerId) {
  const offer = await api(`/offers/${offerId}`);
  let actions = '';
  if (state.me.role === 'estudiante' && offer.status === 'publicada') {
    if (offer.myApplicationStatus) {
      actions += `<span class="badge badge-${esc(offer.myApplicationStatus)}">Postulación: ${esc(
        STATUS_LABELS.application[offer.myApplicationStatus] || offer.myApplicationStatus,
      )}</span>`;
    } else if (Number(offer.filledCount) < Number(offer.slots)) {
      actions += `<button type="button" class="btn btn-primary" data-action="apply-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Postularme</button>`;
    } else {
      actions += '<span class="chip chip-accent">Vacantes completas</span>';
    }
  }
  if (state.me.role === 'coordinador' && offer.status === 'pendiente') {
    actions += `<button type="button" class="btn btn-accent" data-action="validate-offer" data-id="${offer.id}" data-title="${esc(offer.title)}">Validar oferta</button>`;
  }
  if (state.me.role === 'empresa') {
    actions += `<button type="button" class="btn btn-secondary" data-action="view-applications" data-id="${offer.id}">Ver postulaciones (${offer.applicationsCount})</button>`;
  }

  const events = (offer.events || [])
    .map(
      (event) => `
      <div class="timeline-item">
        <strong>${esc(event.note || `${event.fromStatus || ''} → ${event.toStatus || ''}`)}</strong>
        <span>${formatDateTime(event.createdAt)} · ${esc(event.actorName || 'Sistema')}</span>
      </div>`,
    )
    .join('');

  openModal({
    title: offer.title,
    subtitle: `${offer.companyName} · ${offer.area || 'Sin área'}`,
    size: 'modal-lg',
    body: `
      <div class="meta-line" style="margin-bottom: 8px">
        ${statusBadge(offer.status, 'offer')}
        <span class="chip">${esc(modalityLabel(offer.modality))}</span>
        ${
          offer.companyVerified
            ? '<span class="chip chip-blue">Empresa verificada</span>'
            : '<span class="chip chip-accent">Empresa sin verificar</span>'
        }
        <span class="chip">${formatNumber(offer.totalHours)} h totales</span>
      </div>
      ${offer.rejectionReason ? `<div class="alert alert-danger" style="margin: 10px 0">Motivo de rechazo: ${esc(offer.rejectionReason)}</div>` : ''}
      <div class="detail-grid">
        <div class="detail-box"><dt>Horas semanales</dt><dd>${formatNumber(offer.weeklyHours)} h</dd></div>
        <div class="detail-box"><dt>Vacantes</dt><dd>${offer.acceptedCount} de ${offer.slots}</dd></div>
        <div class="detail-box"><dt>Postulaciones</dt><dd>${formatNumber(offer.applicationsCount)}</dd></div>
        <div class="detail-box"><dt>Inicio</dt><dd>${formatDate(offer.startDate)}</dd></div>
        <div class="detail-box"><dt>Culminación</dt><dd>${formatDate(offer.endDate)}</dd></div>
        <div class="detail-box"><dt>Empresa</dt><dd>${esc(offer.companyName)}</dd></div>
      </div>
      <div class="section-title">Descripción</div>
      <p class="muted" style="white-space: pre-line">${esc(offer.description)}</p>
      <div class="section-title">Requisitos</div>
      <p class="muted" style="white-space: pre-line">${esc(offer.requirements || 'Sin requisitos adicionales.')}</p>
      ${events ? `<div class="section-title">Trazabilidad</div><div class="timeline">${events}</div>` : ''}
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cerrar</button>
        ${actions}
      </div>`,
  });
}

export function openValidateOffer(offerId, title) {
  openModal({
    title: 'Validar oferta',
    subtitle: title,
    size: 'modal-sm',
    body: `
      <form data-form="validate-offer" data-id="${offerId}">
        <div class="form-grid">
          <div class="field full">
            <label for="validate-decision">Decisión</label>
            <select id="validate-decision" class="select" name="decision">
              <option value="publicar">Publicar oferta</option>
              <option value="rechazar">Rechazar oferta</option>
            </select>
          </div>
          <div class="field full">
            <label for="validate-reason">Observación o motivo</label>
            <textarea id="validate-reason" class="textarea" name="reason" placeholder="Indica el motivo si la oferta será rechazada."></textarea>
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Confirmar</button>
          </div>
        </div>
      </form>`,
  });
}

export function openCloseOffer(offerId, title) {
  openModal({
    title: 'Cerrar oferta',
    subtitle: title,
    size: 'modal-sm',
    body: `
      <form data-form="close-offer" data-id="${offerId}">
        <p class="muted small">La oferta dejará de estar disponible para nuevas postulaciones. Las postulaciones existentes se conservan.</p>
        <div class="field" style="margin-top: 12px">
          <label for="close-reason">Motivo (opcional)</label>
          <textarea id="close-reason" class="textarea" name="reason" placeholder="Ej. Vacantes cubiertas"></textarea>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn btn-danger">Cerrar oferta</button>
        </div>
      </form>`,
  });
}

export function openApplyOffer(offerId, title) {
  openModal({
    title: 'Enviar postulación',
    subtitle: title,
    body: `
      <form data-form="apply-offer" data-id="${offerId}">
        <div class="alert alert-info">Solo puedes mantener una postulación activa. Tu carta será revisada por la empresa.</div>
        <div class="field" style="margin-top: 14px">
          <label for="cover-letter">Carta de postulación</label>
          <textarea id="cover-letter" class="textarea" name="coverLetter" rows="6" required minlength="30" placeholder="Explica tu motivación, conocimientos y disponibilidad para realizar la pasantía."></textarea>
          <span class="hint">Mínimo 30 caracteres.</span>
        </div>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn btn-primary">Enviar postulación</button>
        </div>
      </form>`,
  });
}