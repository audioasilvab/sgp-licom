import { api, formatError } from './api.js';

const loginForm = document.querySelector('#login-form');
const registerForm = document.querySelector('#register-form');
const authMessage = document.querySelector('#auth-message');
const authTitle = document.querySelector('#auth-title');
const authSubtitle = document.querySelector('#auth-subtitle');
const typeInput = document.querySelector('#register-type');
const studentFields = document.querySelector('#student-fields');
const companyFields = document.querySelector('#company-fields');

const TAB_COPY = {
  login: {
    title: 'Bienvenido de nuevo',
    subtitle: 'Accede con tu cuenta institucional o empresarial.',
  },
  register: {
    title: 'Crea tu cuenta',
    subtitle: 'Registra tus datos para incorporarte al proceso de pasantías.',
  },
};

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function showMessage(type, message, details = []) {
  const list = details.length
    ? `<ul>${details
        .map((detail) => `<li>${escapeHtml(detail.message || detail.field || detail)}</li>`)
        .join('')}</ul>`
    : '';
  authMessage.className = `auth-message visible ${type}`;
  authMessage.innerHTML = `${escapeHtml(message)}${list}`;
}

function clearMessage() {
  authMessage.className = 'auth-message';
  authMessage.innerHTML = '';
}

function setTab(tab) {
  document.querySelectorAll('[data-auth-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.authTab === tab);
  });
  loginForm.hidden = tab !== 'login';
  registerForm.hidden = tab !== 'register';
  authTitle.textContent = TAB_COPY[tab].title;
  authSubtitle.textContent = TAB_COPY[tab].subtitle;
  clearMessage();
}

document.querySelectorAll('[data-auth-tab]').forEach((button) => {
  button.addEventListener('click', () => setTab(button.dataset.authTab));
});

document.querySelectorAll('[data-register-type]').forEach((button) => {
  button.addEventListener('click', () => {
    const type = button.dataset.registerType;
    typeInput.value = type;
    document.querySelectorAll('[data-register-type]').forEach((option) => {
      option.classList.toggle('active', option.dataset.registerType === type);
    });
    studentFields.hidden = type !== 'estudiante';
    companyFields.hidden = type !== 'empresa';
    clearMessage();
  });
});

document.querySelectorAll('[data-email]').forEach((button) => {
  button.addEventListener('click', () => {
    loginForm.email.value = button.dataset.email;
    loginForm.password.value = 'Pasantia123*';
    setTab('login');
    showMessage('success', 'Credenciales de demostración cargadas. Presiona "Entrar al sistema".');
    loginForm.password.focus();
  });
});

function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = 'Procesando...';
  } else if (button.dataset.label) {
    button.textContent = button.dataset.label;
    delete button.dataset.label;
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();
  const email = loginForm.email.value.trim();
  const password = loginForm.password.value;
  if (!email || !password) {
    showMessage('error', 'Debes ingresar tu correo y contraseña.');
    return;
  }
  setBusy(loginForm, true);
  try {
    await api('/auth/login', { method: 'POST', body: { email, password } });
    window.location.href = '/app.html';
  } catch (error) {
    showMessage('error', formatError(error));
    setBusy(loginForm, false);
  }
});

function optionalValue(formData, key) {
  const value = formData.get(key);
  return typeof value === 'string' ? value.trim() : '';
}

function numberOrUndefined(formData, key) {
  const value = optionalValue(formData, key);
  if (value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();
  const type = typeInput.value;
  const formData = new FormData(registerForm);
  const base = {
    type,
    email: optionalValue(formData, 'email'),
    password: optionalValue(formData, 'password'),
  };

  if (!base.email || !base.password) {
    showMessage('error', 'El correo y la contraseña son obligatorios.');
    return;
  }

  const payload =
    type === 'estudiante'
      ? {
          ...base,
          fullName: optionalValue(formData, 'fullName'),
          ci: optionalValue(formData, 'ci'),
          career: optionalValue(formData, 'career'),
          semester: numberOrUndefined(formData, 'semester'),
          creditsApproved: numberOrUndefined(formData, 'creditsApproved'),
          phone: optionalValue(formData, 'phone'),
        }
      : {
          ...base,
          companyName: optionalValue(formData, 'companyName'),
          rif: optionalValue(formData, 'rif'),
          sector: optionalValue(formData, 'sector'),
          contactName: optionalValue(formData, 'contactName'),
          contactPhone: optionalValue(formData, 'contactPhone'),
          phone: optionalValue(formData, 'contactPhone'),
          address: optionalValue(formData, 'address'),
          website: optionalValue(formData, 'website'),
        };

  setBusy(registerForm, true);
  try {
    await api('/auth/register', { method: 'POST', body: payload });
    showMessage('success', 'Registro exitoso. Redirigiendo al sistema...');
    window.location.href = '/app.html';
  } catch (error) {
    showMessage('error', formatError(error), error.details || []);
    setBusy(registerForm, false);
  }
});

(async function checkSession() {
  try {
    await api('/auth/me');
    window.location.href = '/app.html';
  } catch {
    return;
  }
})();