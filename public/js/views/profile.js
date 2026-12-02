import { api } from '../api.js';
import { state } from '../state.js';
import {
  esc,
  formatDateTime,
  openModal,
  pageHead,
  roleLabel,
} from '../ui.js';

function accountPanel(user) {
  return `
    <section class="panel">
      <div class="panel-head"><div><h3>Cuenta</h3><p>Información de acceso al sistema.</p></div></div>
      <div class="detail-grid">
        <div class="detail-box"><dt>Correo</dt><dd>${esc(user.email)}</dd></div>
        <div class="detail-box"><dt>Rol</dt><dd>${esc(roleLabel(user.role))}</dd></div>
        <div class="detail-box"><dt>Estado</dt><dd>${user.active ? 'Activa' : 'Inactiva'}</dd></div>
        <div class="detail-box"><dt>Registro</dt><dd>${formatDateTime(user.createdAt)}</dd></div>
      </div>
    </section>`;
}

function studentFields(student) {
  return `
    <div class="field">
      <label for="profile-ci">Cédula de identidad</label>
      <input id="profile-ci" class="input" name="ci" value="${esc(student?.ci || '')}" placeholder="Ej. 28555111" />
    </div>
    <div class="field">
      <label for="profile-career">Carrera</label>
      <input id="profile-career" class="input" name="career" value="${esc(student?.career || '')}" placeholder="Licenciatura en Computación" />
    </div>
    <div class="field">
      <label for="profile-semester">Semestre</label>
      <input id="profile-semester" class="input" type="number" name="semester" min="1" max="20" value="${esc(student?.semester ?? '')}" />
    </div>
    <div class="field">
      <label for="profile-credits">Créditos aprobados</label>
      <input id="profile-credits" class="input" type="number" name="creditsApproved" min="0" max="400" value="${esc(student?.creditsApproved ?? '')}" />
    </div>`;
}

function companyFields(company) {
  return `
    <div class="field full">
      <label for="profile-company-name">Razón social</label>
      <input id="profile-company-name" class="input" name="companyName" value="${esc(company.name || '')}" required minlength="2" />
    </div>
    <div class="field">
      <label for="profile-rif">RIF</label>
      <input id="profile-rif" class="input" name="rif" value="${esc(company.rif || '')}" placeholder="J-12345678-9" />
    </div>
    <div class="field">
      <label for="profile-sector">Sector</label>
      <input id="profile-sector" class="input" name="sector" value="${esc(company.sector || '')}" placeholder="Tecnología" />
    </div>
    <div class="field full">
      <label for="profile-address">Dirección</label>
      <input id="profile-address" class="input" name="address" value="${esc(company.address || '')}" placeholder="Dirección fiscal" />
    </div>
    <div class="field">
      <label for="profile-contact">Persona de contacto</label>
      <input id="profile-contact" class="input" name="contactName" value="${esc(company.contactName || '')}" />
    </div>
    <div class="field">
      <label for="profile-contact-phone">Teléfono de contacto</label>
      <input id="profile-contact-phone" class="input" name="contactPhone" value="${esc(company.contactPhone || '')}" />
    </div>
    <div class="field full">
      <label for="profile-website">Sitio web</label>
      <input id="profile-website" class="input" name="website" value="${esc(company.website || '')}" placeholder="https://" />
    </div>`;
}

function academicFields(user) {
  return `
    <div class="field full">
      <label for="profile-department">Departamento</label>
      <input id="profile-department" class="input" name="department" value="${esc(user.academicTutor?.department || '')}" placeholder="Departamento de Computación" />
    </div>`;
}

function businessTutorFields(user) {
  return `
    <div class="field full">
      <label for="profile-position">Cargo en la empresa</label>
      <input id="profile-position" class="input" name="position" value="${esc(user.businessTutor?.position || '')}" placeholder="Ej. Líder de Desarrollo" />
    </div>`;
}

function tutorsPanel(company) {
  const tutors = company.tutors || [];
  return `
    <section class="panel" style="margin-top: 18px">
      <div class="panel-head">
        <div><h3>Tutores empresariales</h3><p>Supervisan y validan las horas de los pasantes.</p></div>
        <button type="button" class="btn btn-primary btn-sm" data-action="create-business-tutor">Añadir tutor</button>
      </div>
      ${
        tutors.length
          ? `<div class="table-wrap">
              <table class="table">
                <thead><tr><th>Nombre</th><th>Correo</th><th>Cargo</th><th>Estado</th><th>Acciones</th></tr></thead>
                <tbody>
                  ${tutors
                    .map(
                      (tutor) => `
                  <tr>
                    <td><span class="cell-title">${esc(tutor.fullName)}</span></td>
                    <td>${esc(tutor.email)}</td>
                    <td>${esc(tutor.position || 'Sin cargo')}</td>
                    <td>${tutor.active ? '<span class="badge badge-publicada">Activo</span>' : '<span class="badge badge-rechazada">Inactivo</span>'}</td>
                    <td>
                      <button type="button" class="btn ${tutor.active ? 'btn-danger-soft' : 'btn-success-soft'} btn-sm" data-action="toggle-business-tutor" data-id="${tutor.id}" data-active="${tutor.active ? '0' : '1'}" data-name="${esc(tutor.fullName)}">${tutor.active ? 'Desactivar' : 'Activar'}</button>
                    </td>
                  </tr>`,
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
          : '<p class="muted small">Aún no hay tutores empresariales registrados.</p>'
      }
    </section>`;
}

export async function buildProfile() {
  const user = await api('/users/profile');
  const isCompany = user.role === 'empresa';
  const company = isCompany ? await api('/companies/me') : null;
  const companyData = company
    ? {
        ...company,
        contactName: company.contactName || company.contact_name,
        contactPhone: company.contactPhone || company.contact_phone,
      }
    : null;

  let extraFields = '';
  if (user.role === 'estudiante') extraFields = studentFields(user.student);
  if (user.role === 'empresa') extraFields = companyFields(companyData);
  if (user.role === 'tutor_academico') extraFields = academicFields(user);
  if (user.role === 'tutor_empresarial') extraFields = businessTutorFields(user);

  return `
    ${pageHead(
      'Cuenta',
      'Mi perfil',
      'Mantén actualizados tus datos personales y de contacto.',
      '',
    )}
    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><div><h3>Datos personales</h3><p>Esta información se usa en cartas y constancias.</p></div></div>
        <form data-form="profile-form">
          <div class="form-grid">
            <div class="field full">
              <label for="profile-name">Nombre completo</label>
              <input id="profile-name" class="input" name="fullName" value="${esc(user.fullName)}" required minlength="3" />
            </div>
            <div class="field">
              <label for="profile-email">Correo electrónico</label>
              <input id="profile-email" class="input" value="${esc(user.email)}" disabled />
            </div>
            <div class="field">
              <label for="profile-phone">Teléfono</label>
              <input id="profile-phone" class="input" name="phone" value="${esc(user.phone || '')}" placeholder="+58 424-0000000" />
            </div>
            ${extraFields}
            <div class="form-actions full">
              <button type="submit" class="btn btn-primary">Guardar cambios</button>
            </div>
          </div>
        </form>
      </section>
      ${accountPanel(user)}
    </div>
    ${isCompany ? tutorsPanel(company) : ''}`;
}

export function openCreateBusinessTutor() {
  openModal({
    title: 'Añadir tutor empresarial',
    subtitle: 'La cuenta podrá validar horas y evaluar pasantes de tu empresa.',
    body: `
      <form data-form="create-business-tutor">
        <div class="form-grid">
          <div class="field full">
            <label for="tutor-name">Nombre completo</label>
            <input id="tutor-name" class="input" name="fullName" required minlength="3" placeholder="Nombre y apellido" />
          </div>
          <div class="field">
            <label for="tutor-email">Correo electrónico</label>
            <input id="tutor-email" class="input" type="email" name="email" required placeholder="tutor@empresa.com" />
          </div>
          <div class="field">
            <label for="tutor-password">Contraseña temporal</label>
            <input id="tutor-password" class="input" type="password" name="password" required minlength="8" placeholder="Mínimo 8 caracteres" />
          </div>
          <div class="field">
            <label for="tutor-phone">Teléfono</label>
            <input id="tutor-phone" class="input" name="phone" placeholder="+58 424-0000000" />
          </div>
          <div class="field">
            <label for="tutor-position">Cargo</label>
            <input id="tutor-position" class="input" name="position" placeholder="Ej. Líder de Desarrollo" />
          </div>
          <div class="form-actions full">
            <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
            <button type="submit" class="btn btn-primary">Crear tutor</button>
          </div>
        </div>
      </form>`,
  });
}

export function openToggleBusinessTutor(tutorId, name, active) {
  openModal({
    title: active ? 'Activar tutor' : 'Desactivar tutor',
    subtitle: name,
    size: 'modal-sm',
    body: `
      <form data-form="toggle-business-tutor" data-id="${tutorId}" data-active="${active ? '1' : '0'}">
        <p class="muted small">${
          active
            ? 'El tutor podrá volver a iniciar sesión y gestionar a sus pasantes.'
            : 'El tutor no podrá iniciar sesión mientras esté desactivado.'
        }</p>
        <div class="form-actions">
          <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
          <button type="submit" class="btn ${active ? 'btn-primary' : 'btn-danger'}">${active ? 'Activar' : 'Desactivar'}</button>
        </div>
      </form>`,
  });
}