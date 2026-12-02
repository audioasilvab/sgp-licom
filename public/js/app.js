import { api, formatError } from './api.js';
import { handleAction, handleForm } from './actions.js';
import { onRefresh, state } from './state.js';
import {
  ROLE_LABELS,
  esc,
  initials,
  loadingTemplate,
  roleLabel,
} from './ui.js';
import { buildDashboard } from './views/dashboard.js';
import { buildOffers } from './views/offers.js';
import { buildApplications } from './views/applications.js';
import { buildInternships } from './views/internships.js';
import { buildActors } from './views/actors.js';
import { buildReports } from './views/reports.js';
import { buildProfile } from './views/profile.js';

const BUILDERS = {
  dashboard: buildDashboard,
  offers: buildOffers,
  applications: buildApplications,
  internships: buildInternships,
  actors: buildActors,
  reports: buildReports,
  profile: buildProfile,
};

const ROUTE_META = {
  dashboard: { title: 'Panel', subtitle: 'Resumen general del proceso de pasantías' },
  offers: { title: 'Ofertas', subtitle: 'Gestión y consulta de ofertas de pasantía' },
  applications: { title: 'Postulaciones', subtitle: 'Trazabilidad de las postulaciones' },
  internships: { title: 'Pasantías', subtitle: 'Seguimiento de horas y evaluaciones' },
  actors: { title: 'Actores', subtitle: 'Empresas, tutores y estudiantes' },
  reports: { title: 'Reportes', subtitle: 'Indicadores del proceso' },
  profile: { title: 'Mi perfil', subtitle: 'Datos personales y de contacto' },
};

const NAV = {
  coordinador: ['dashboard', 'offers', 'applications', 'internships', 'actors', 'reports', 'profile'],
  empresa: ['dashboard', 'offers', 'applications', 'internships', 'reports', 'profile'],
  estudiante: ['dashboard', 'offers', 'applications', 'internships', 'profile'],
  tutor_academico: ['dashboard', 'internships', 'profile'],
  tutor_empresarial: ['dashboard', 'internships', 'profile'],
};

const view = document.querySelector('#view');
const nav = document.querySelector('#nav');
const sidebarUser = document.querySelector('#sidebar-user');
const pageTitle = document.querySelector('#page-title');
const pageSubtitle = document.querySelector('#page-subtitle');
const topbarRole = document.querySelector('#topbar-role');

function allowedRoutes() {
  return NAV[state.me?.role] || ['dashboard'];
}

function parseHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const route = path || 'dashboard';
  return { route, params: new URLSearchParams(query) };
}

function renderShell(activeRoute) {
  const routes = allowedRoutes();
  nav.innerHTML = routes
    .map(
      (route) => `
      <a class="nav-link ${route === activeRoute ? 'active' : ''}" href="#/${route}">
        <span class="nav-dot" aria-hidden="true"></span>
        <span>${esc(ROUTE_META[route].title)}</span>
      </a>`,
    )
    .join('');

  sidebarUser.innerHTML = `
    <div class="avatar">${esc(initials(state.me.fullName))}</div>
    <div class="user-meta">
      <strong>${esc(state.me.fullName)}</strong>
      <span>${esc(roleLabel(state.me.role))}</span>
    </div>`;

  topbarRole.textContent = ROLE_LABELS[state.me.role] || state.me.role;
}

function errorView(error) {
  return `
    <div class="empty-state">
      <div class="empty-mark">!</div>
      <h3>No se pudo cargar la información</h3>
      <p>${esc(formatError(error))}</p>
      <button type="button" class="btn btn-primary" data-action="reload-route">Reintentar</button>
    </div>`;
}

async function renderView() {
  if (!state.me) return;
  const token = ++state.renderToken;
  const { route, params } = parseHash();
  const allowed = allowedRoutes();
  const target = allowed.includes(route) ? route : 'dashboard';

  if (target !== route) {
    window.location.hash = `#/${target}`;
    return;
  }

  state.route = target;
  state.params = params;
  const meta = ROUTE_META[target];

  pageTitle.textContent = meta.title;
  pageSubtitle.textContent = meta.subtitle;
  document.title = `${meta.title} | Gestión de Pasantías Académicas`;
  renderShell(target);
  view.innerHTML = loadingTemplate();

  try {
    const html = await BUILDERS[target]();
    if (token !== state.renderToken) return;
    view.innerHTML = html;
  } catch (error) {
    if (token !== state.renderToken) return;
    view.innerHTML = errorView(error);
  }
}

async function bootstrap() {
  try {
    state.me = await api('/auth/me');
  } catch {
    window.location.href = '/';
    return;
  }

  if (!state.me) {
    window.location.href = '/';
    return;
  }

  if (!window.location.hash) {
    window.history.replaceState(null, '', '#/dashboard');
  }

  document.addEventListener('click', handleAction);
  document.addEventListener('submit', handleForm);
  window.addEventListener('hashchange', () => {
    document.body.classList.remove('nav-open');
    renderView();
  });
  onRefresh(renderView);
  await renderView();
}

bootstrap();