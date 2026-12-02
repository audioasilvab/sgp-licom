import { api } from '../api.js';
import {
  emptyState,
  esc,
  formatNumber,
  openModal,
  pageHead,
  statCard,
} from '../ui.js';

function usersTable(users, role) {
  if (!users.length) {
    return '<p class="muted small">No hay cuentas registradas.</p>';
  }
  return `
    <div class="table-wrap">
      <table class="table" style="min-width: 520px">
        <thead><tr><th>Nombre</th><th>${role === 'estudiante' ? 'Cédula / Carrera' : role === 'tutor_empresarial' ? 'Empresa / Cargo' : 'Departamento'}</th><th>Estado</th><th>Acciones</th></tr></thead>
        <tbody>
          ${users
            .map(
              (user) => `
            <tr>
              <td><span class="cell-title">${esc(user.fullName)}</span><span class="cell-sub">${esc(user.email)}</span></td>
              <td>
                ${
                  role === 'estudiante'
                    ? `<span class="cell-sub">C.I. ${esc(user.ci || 'Sin cédula')}</span><span class="cell-sub">${esc(user.career || '')}</span>`
                    : role === 'tutor_empresarial'
                      ? `<span class="cell-sub">${esc(user.businessTutorCompanyName || 'Sin empresa')}</span><span class="cell-sub">${esc(user.businessTutorPosition || 'Sin cargo')}</span>`
                      : `<span class="cell-sub">${esc(user.department || 'Sin departamento')}</span>`
                }
              </td>
              <td>${user.active ? '<span class="badge badge-publicada">Activo</span>' : '<span class="badge badge-rechazada">Inactivo</span>'}</td>
              <td>
                <button type="button" class="btn ${user.active ? 'btn-danger-soft' : 'btn-success-soft'} btn-sm" data-action="toggle-user" data-id="${user.id}" data-active="${user.active ? '0' : '1'}" data-name="${esc(user.fullName)}">${user.active ? 'Desactivar' : 'Activar'}</button>
              </td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
}

export async function buildActors() {
  const [companies, academicTutors, businessTutors, students] = await Promise.all([
    api('/companies'),
    api('/users?role=tutor_academico'),
    api('/users?role=tutor_empresarial'),
    api('/users?role=estudiante'),
  ]);
  const pendingCompanies = companies.filter((company) => !company.verified).length;

  return `
    ${pageHead(
      'Administración',
      'Actores del proceso',
      'Verifica empresas, administra cuentas de tutores y controla el acceso de los usuarios.',
      `<button type="button" class="btn btn-secondary" data-action="create-user" data-role="tutor_academico">Crear tutor académico</button>
       <button type="button" class="btn btn-primary" data-action="create-user" data-role="tutor_empresarial">Crear tutor empresarial</button>`,
    )}
    <div class="stats-grid">
      ${statCard('Empresas', companies.length, `${pendingCompanies} por verificar`, pendingCompanies ? 'warning' : 'success')}
      ${statCard('Tutores académicos', academicTutors.length, 'Cuentas registradas', '')}
      ${statCard('Tutores empresariales', businessTutors.length, 'Vinculados a empresas', '')}
      ${statCard('Estudiantes', students.length, 'Cuentas registradas', '')}
    </div>

    <section class="panel">
      <div class="panel-head">
        <div><h3>Empresas</h3><p>La verificación habilita la publicación de ofertas.</p></div>
        <span class="chip ${pendingCompanies ? 'chip-accent' : ''}">${pendingCompanies} pendientes</span>
      </div>
      ${
        companies.length
          ? `<div class="table-wrap">
              <table class="table">
                <thead><tr><th>Empresa</th><th>RIF / Sector</th><th>Contacto</th><th>Ofertas</th><th>Tutores</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>
                  ${companies
                    .map(
                      (company) => `
                  <tr>
                    <td><span class="cell-title">${esc(company.name)}</span><span class="cell-sub">${esc(company.email)}</span></td>
                    <td><span class="cell-sub">${esc(company.rif || 'Sin RIF')}</span><span class="cell-sub">${esc(company.sector || 'Sin sector')}</span></td>
                    <td><span class="cell-sub">${esc(company.contactName || 'Sin contacto')}</span><span class="cell-sub">${esc(company.contactPhone || '')}</span></td>
                    <td>${formatNumber(company.offersCount)}</td>
                    <td>${formatNumber(company.tutorsCount)}</td>
                    <td>${company.verified ? '<span class="badge badge-publicada">Verificada</span>' : '<span class="badge badge-pendiente">Pendiente</span>'}</td>
                    <td>
                      <button type="button" class="btn ${company.verified ? 'btn-ghost' : 'btn-accent'} btn-sm" data-action="verify-company" data-id="${company.id}" data-verified="${company.verified ? '0' : '1'}" data-name="${esc(company.name)}">${company.verified ? 'Retirar verificación' : 'Verificar'}</button>
                    </td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : emptyState('Sin empresas', 'Aún no hay empresas registradas en el sistema.')
      }
    </section>

    <div class="grid-2" style="margin-top: 18px">
      <section class="panel">
        <div class="panel-head">
          <div><h3>Tutores académicos</h3><p>Supervisan la formación del pasante.</p></div>
        </div>
        ${usersTable(academicTutors, 'tutor_academico')}
      </section>
      <section class="panel">
        <div class="panel-head">
          <div><h3>Tutores empresariales</h3><p>Validan horas y evalúan en el puesto.</p></div>
        </div>
        ${usersTable(businessTutors, 'tutor_empresarial')}
      </section>
    </div>

    <section class="panel" style="margin-top: 18px">
      <div class="panel-head">
        <div><h3>Estudiantes</h3><p>Cuentas registradas en el sistema.</p></div>
      </div>
      ${usersTable(students, 'estudiante')}
    </section>`;
}

export async function openCreateUser(role) {
  const companies = role === 'tutor_empresarial' ? await api('/companies') : [];
  const verifiedCompanies = companies.filter((company) => company.verified);
  openModal({
    title:
      role === 'tutor_empresarial' ? 'Crear tutor empresarial' : 'Crear tutor académico',
    subtitle: 'La cuenta recibirá acceso al sistema con el rol seleccionado.',
    body: `
      <form data-form="create-user" data-role="${esc(role)}">
        <div class="form-grid">
          <div class="field full">
            <label for="user-name">Nombre completo</label>
            <input id="user-name" class="input" name="fullName" required minlength="3" placeholder="Nombre y apellido" />
          </div>
          <div class="field">
            <label for="user-email">Correo electrónico</label>
            <input id="user-email" class="input" type="email" name="email" required placeholder="correo@institucion.edu.ve" />
          </div>
          <div class="field">
            <label for="user-password">Contraseña temporal</label>
            <input id="user-password" class="input" type="password" name="password" required minlength="8" placeholder="Mínimo 8 caracteres" />
          </div>
          <div class="field">
            <label for="user-phone">Teléfono</label>
            <input id="user-phone" class="input" name="phone" placeholder="+58 424-0000000" />
          </div>
          ${
            role === 'tutor_academico'
              ? `<div class="field">
                  <label for="user-department">Departamento</label>
                  <input id="user-department" class="input" name="department" placeholder="Ej. Departamento de Computación" />
                </div>`
              : `<div class="field">
                  <label for="user-company">Empresa</label>
                  <select id="user-company" class="select" name="companyId" required>
                    <option value="">Selecciona una empresa verificada</option>
                    ${verifiedCompanies
                      .map(
                        (company) =>
                          `<option value="${company.id}">${esc(company.name)}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
                <div class="field">
                  <label for="user-position">Cargo</label>
                  <input id="user-position" class="input" name="position" placeholder="Ej. Líder de Desarrollo" />
                </div>`
          }
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Crear cuenta</button>
          </div>
        </div>
      </form>`,
  });
}

export function openVerifyCompany(companyId, name, verified) {
  openModal({
    title: verified ? 'Verificar empresa' : 'Retirar verificación',
    subtitle: name,
    size: 'modal-sm',
    body: `
      <form data-form="verify-company" data-id="${companyId}" data-verified="${verified ? '1' : '0'}">
        <p class="muted small">${
          verified
            ? 'Al verificar la empresa, sus ofertas podrán ser validadas y publicadas.'
            : 'La empresa dejará de poder publicar ofertas hasta ser verificada nuevamente.'
        }</p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn ${verified ? 'btn-primary' : 'btn-danger'}">${verified ? 'Verificar empresa' : 'Retirar verificación'}</button>
        </div>
      </form>`,
  });
}

export function openToggleUser(userId, name, active) {
  openModal({
    title: active ? 'Activar cuenta' : 'Desactivar cuenta',
    subtitle: name,
    size: 'modal-sm',
    body: `
      <form data-form="toggle-user" data-id="${userId}" data-active="${active ? '1' : '0'}">
        <p class="muted small">${
          active
            ? 'El usuario podrá iniciar sesión y acceder al sistema nuevamente.'
            : 'El usuario no podrá iniciar sesión mientras la cuenta esté desactivada.'
        }</p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn ${active ? 'btn-primary' : 'btn-danger'}">${active ? 'Activar' : 'Desactivar'}</button>
        </div>
      </form>`,
  });
}