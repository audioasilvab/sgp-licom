export const ROLE_LABELS = {
  coordinador: 'Coordinador de pasantías',
  estudiante: 'Estudiante',
  empresa: 'Empresa',
  tutor_academico: 'Tutor académico',
  tutor_empresarial: 'Tutor empresarial',
};

export const ROLE_HOME_SUBTITLES = {
  coordinador: 'Supervisa ofertas, postulaciones, pasantías y actores del proceso.',
  estudiante: 'Consulta oportunidades, postúlate y haz seguimiento a tus horas.',
  empresa: 'Publica vacantes, evalúa candidatos y acredita las horas de tus pasantes.',
  tutor_academico: 'Acompaña la formación del pasante y registra su evaluación académica.',
  tutor_empresarial:
    'Valida las horas del pasante y registra su evaluación en el puesto de trabajo.',
};

export const STATUS_LABELS = {
  offer: {
    pendiente: 'Por validar',
    publicada: 'Publicada',
    rechazada: 'Rechazada',
    cerrada: 'Cerrada',
  },
  application: {
    postulada: 'Postulada',
    en_revision: 'En revisión',
    preseleccionada: 'Preseleccionada',
    aceptada: 'Aceptada',
    rechazada: 'Rechazada',
    retirada: 'Retirada',
  },
  internship: {
    pendiente_aprobacion: 'Pendiente',
    en_curso: 'En curso',
    finalizada: 'Finalizada',
    cancelada: 'Cancelada',
  },
  hour: {
    pendiente: 'Pendiente',
    validada: 'Validada',
    rechazada: 'Rechazada',
  },
};

export const OFFER_STATUS_OPTIONS = ['pendiente', 'publicada', 'rechazada', 'cerrada'];
export const APPLICATION_STATUS_OPTIONS = [
  'postulada',
  'en_revision',
  'preseleccionada',
  'aceptada',
  'rechazada',
  'retirada',
];
export const INTERNSHIP_STATUS_OPTIONS = ['en_curso', 'finalizada', 'cancelada'];

const toastRoot = document.querySelector('#toast-root');
const modalRoot = document.querySelector('#modal-root');

let currentDocumentHtml = '';

export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function nl2br(value) {
  return esc(value).replaceAll('\n', '<br />');
}

export function initials(name) {
  const parts = String(name || '')
    .replace(/\b(Prof|Profa|Ing|Lic|Dr|Dra)\.?\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'US';
}

export function firstName(name) {
  const parts = String(name || '')
    .replace(/\b(Prof|Profa|Ing|Lic|Dr|Dra)\.?\b/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return parts[0] || name || '';
}

export function roleLabel(role) {
  return ROLE_LABELS[role] || role;
}

export function statusBadge(status, context) {
  const label = STATUS_LABELS[context]?.[status] || String(status || '').replaceAll('_', ' ');
  return `<span class="badge badge-${esc(status)}">${esc(label)}</span>`;
}

export function modalityLabel(value) {
  return { presencial: 'Presencial', remoto: 'Remoto', hibrido: 'Híbrido' }[value] || value;
}

export function formatDate(value) {
  if (!value) return 'Por definir';
  const text = String(value).slice(0, 10);
  const date = new Date(`${text}T12:00:00`);
  if (Number.isNaN(date.getTime())) return esc(value);
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(`${String(value).replace(' ', 'T')}Z`);
  if (Number.isNaN(date.getTime())) return esc(value);
  return new Intl.DateTimeFormat('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('es-VE');
}

export function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function addDaysIso(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function queryString(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function options(values, selected, labeler) {
  return values
    .map((value) => {
      const label = labeler ? labeler(value) : value;
      return `<option value="${esc(value)}" ${value === selected ? 'selected' : ''}>${esc(label)}</option>`;
    })
    .join('');
}

export function statCard(label, value, hint, tone = '') {
  return `
    <article class="stat-card" ${tone ? `data-tone="${esc(tone)}"` : ''}>
      <span class="stat-label">${esc(label)}</span>
      <div class="stat-value">${esc(formatNumber(value))}</div>
      ${hint ? `<div class="stat-hint">${esc(hint)}</div>` : ''}
    </article>`;
}

export function progressBlock(percent, validated, total) {
  const pct = Math.max(0, Math.min(100, Number(percent) || 0));
  const tone = pct >= 100 ? 'success' : pct >= 50 ? '' : 'warning';
  return `
    <div class="progress-block">
      <div class="progress-label"><span>${pct.toFixed(1)}%</span><span>${formatNumber(validated)} / ${formatNumber(total)} h</span></div>
      <div class="progress ${tone}"><span style="width: ${pct}%"></span></div>
    </div>`;
}

export function emptyState(title, text, action = '') {
  return `
    <div class="empty-state">
      <div class="empty-mark">·</div>
      <h3>${esc(title)}</h3>
      <p>${esc(text)}</p>
      ${action}
    </div>`;
}

export function loadingTemplate() {
  const cards = Array.from({ length: 4 })
    .map(() => '<div class="stat-card skeleton skeleton-card"></div>')
    .join('');
  return `
    <div class="stats-grid">${cards}</div>
    <div class="panel">
      <div class="skeleton skeleton-line" style="width: 30%"></div>
      <div class="skeleton skeleton-line" style="width: 90%"></div>
      <div class="skeleton skeleton-line" style="width: 75%"></div>
      <div class="skeleton skeleton-line" style="width: 50%"></div>
    </div>`;
}

export function pageHead(eyebrow, title, description, actions = '') {
  return `
    <div class="page-head">
      <div>
        <p class="eyebrow">${esc(eyebrow)}</p>
        <h2>${esc(title)}</h2>
        <p>${esc(description)}</p>
      </div>
      ${actions ? `<div class="page-actions">${actions}</div>` : ''}
    </div>`;
}

export function toast(message, type = 'success') {
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.textContent = message;
  toastRoot.append(element);
  setTimeout(() => element.remove(), 4500);
}

export function openModal({ title, subtitle = '', body, size = '', footer = '' }) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-action="close-modal">
      <div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-header">
          <div>
            <h3>${esc(title)}</h3>
            ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="Cerrar">&times;</button>
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      </div>
    </div>`;
  document.body.classList.add('modal-open');
  const focusable = modalRoot.querySelector('input:not([type="hidden"]), select, textarea');
  if (focusable) setTimeout(() => focusable.focus(), 40);
}

export function closeModal() {
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
}

export function openDocumentModal(title, subtitle, html) {
  currentDocumentHtml = html;
  openModal({
    title,
    subtitle,
    size: 'modal-lg',
    body: `
      <div class="document-viewer">${html}</div>
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cerrar</button>
        <button type="button" class="btn btn-primary" data-action="print-document">Imprimir documento</button>
      </div>`,
  });
}

export function printCurrentDocument() {
  if (!currentDocumentHtml) return;
  const win = window.open('', '_blank', 'width=980,height=760');
  if (!win) {
    toast('Permite las ventanas emergentes para imprimir el documento.', 'error');
    return;
  }
  win.document.open();
  win.document.write(currentDocumentHtml);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 350);
}