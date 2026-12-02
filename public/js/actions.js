import { api, formatError } from './api.js';
import { requestRefresh, state } from './state.js';
import {
  closeModal,
  printCurrentDocument,
  toast,
} from './ui.js';
import {
  openOfferForm,
  openOfferDetail,
  openValidateOffer,
  openCloseOffer,
  openApplyOffer,
} from './views/offers.js';
import {
  openApplicationLetter,
  openDecisionApplication,
  openApproveApplication,
  openWithdrawApplication,
} from './views/applications.js';
import {
  openInternshipDetail,
  openReviewHour,
  openFinalizeInternship,
  openCancelInternship,
  openReassignTutors,
  openAcceptanceLetter,
  openCertificate,
} from './views/internships.js';
import {
  openCreateUser,
  openVerifyCompany,
  openToggleUser,
} from './views/actors.js';
import {
  openCreateBusinessTutor,
  openToggleBusinessTutor,
} from './views/profile.js';

function number(value) {
  return Number(value);
}

function withoutEmpty(payload) {
  return Object.fromEntries(
    Object.entries(payload).filter(([, value]) => value !== undefined),
  );
}

function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = 'Procesando...';
    button.disabled = true;
  } else {
    if (button.dataset.label) {
      button.textContent = button.dataset.label;
      delete button.dataset.label;
    }
    button.disabled = false;
  }
}

async function runOpener(loader) {
  try {
    await loader();
  } catch (error) {
    toast(formatError(error), 'error');
  }
}

export async function handleAction(event) {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;
  if (trigger.classList.contains('modal-backdrop') && event.target !== trigger) return;

  const action = trigger.dataset.action;
  const id = trigger.dataset.id ? number(trigger.dataset.id) : null;

  switch (action) {
    case 'toggle-menu':
      document.body.classList.toggle('nav-open');
      break;
    case 'reload-route':
      requestRefresh();
      break;
    case 'close-modal':
      closeModal();
      break;
    case 'logout':
      try {
        await api('/auth/logout', { method: 'POST' });
      } catch {
        window.location.href = '/';
        return;
      }
      window.location.href = '/';
      break;
    case 'new-offer':
      openOfferForm();
      break;
    case 'view-offer':
      await runOpener(() => openOfferDetail(id));
      break;
    case 'validate-offer':
      openValidateOffer(id, trigger.dataset.title || '');
      break;
    case 'close-offer':
      openCloseOffer(id, trigger.dataset.title || '');
      break;
    case 'apply-offer':
      openApplyOffer(id, trigger.dataset.title || '');
      break;
    case 'view-applications':
      closeModal();
      window.location.hash = `#/applications?offerId=${id}`;
      break;
    case 'view-application-letter':
      await runOpener(() => openApplicationLetter(id));
      break;
    case 'decide-application':
      await runOpener(() => openDecisionApplication(id));
      break;
    case 'approve-application':
      await runOpener(() => openApproveApplication(id));
      break;
    case 'withdraw-application':
      openWithdrawApplication(id, trigger.dataset.title || '');
      break;
    case 'view-internship':
      await runOpener(() => openInternshipDetail(id));
      break;
    case 'review-hour':
      openReviewHour(id, number(trigger.dataset.log), trigger.dataset.status);
      break;
    case 'finalize-internship':
      openFinalizeInternship(id);
      break;
    case 'cancel-internship':
      openCancelInternship(id);
      break;
    case 'reassign-tutors':
      await runOpener(() => openReassignTutors(id));
      break;
    case 'view-letter':
      await runOpener(() => openAcceptanceLetter(id));
      break;
    case 'view-certificate':
      await runOpener(() => openCertificate(id));
      break;
    case 'verify-company':
      openVerifyCompany(id, trigger.dataset.name || '', trigger.dataset.verified === '1');
      break;
    case 'create-user':
      await runOpener(() => openCreateUser(trigger.dataset.role));
      break;
    case 'toggle-user':
      openToggleUser(id, trigger.dataset.name || '', trigger.dataset.active === '1');
      break;
    case 'create-business-tutor':
      openCreateBusinessTutor();
      break;
    case 'toggle-business-tutor':
      openToggleBusinessTutor(id, trigger.dataset.name || '', trigger.dataset.active === '1');
      break;
    case 'print-document':
      printCurrentDocument();
      break;
    case 'clear-offer-filters':
      state.offerFilters = { q: '', status: '', modality: '' };
      requestRefresh();
      break;
    case 'clear-application-filters':
      state.applicationFilters = { q: '', status: '' };
      requestRefresh();
      break;
    case 'clear-internship-filters':
      state.internshipFilters = { q: '', status: '' };
      requestRefresh();
      break;
    default:
      break;
  }
}

async function submitFilters(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  if (form.dataset.form === 'offer-filters') {
    state.offerFilters = {
      q: String(data.q || '').trim(),
      status: String(data.status || ''),
      modality: String(data.modality || ''),
    };
  }
  if (form.dataset.form === 'application-filters') {
    state.applicationFilters = {
      q: String(data.q || '').trim(),
      status: String(data.status || ''),
    };
  }
  if (form.dataset.form === 'internship-filters') {
    state.internshipFilters = {
      q: String(data.q || '').trim(),
      status: String(data.status || ''),
    };
  }
  requestRefresh();
}

async function submitAction(form) {
  const name = form.dataset.form;
  const id = form.dataset.id ? number(form.dataset.id) : null;
  const data = Object.fromEntries(new FormData(form).entries());
  let message = '';

  switch (name) {
    case 'create-offer':
      await api('/offers', {
        method: 'POST',
        body: {
          title: String(data.title || '').trim(),
          description: String(data.description || '').trim(),
          requirements: String(data.requirements || '').trim(),
          area: String(data.area || '').trim(),
          modality: data.modality,
          slots: number(data.slots),
          weeklyHours: number(data.weeklyHours),
          totalHours: number(data.totalHours),
          startDate: data.startDate || '',
          endDate: data.endDate || '',
        },
      });
      message = 'Oferta registrada y enviada a validación';
      break;
    case 'validate-offer':
      await api(`/offers/${id}/validate`, {
        method: 'PATCH',
        body: {
          decision: data.decision,
          reason: String(data.reason || '').trim(),
        },
      });
      message = data.decision === 'publicar' ? 'Oferta publicada' : 'Oferta rechazada';
      break;
    case 'close-offer':
      await api(`/offers/${id}/close`, {
        method: 'PATCH',
        body: { reason: String(data.reason || '').trim() },
      });
      message = 'Oferta cerrada';
      break;
    case 'apply-offer':
      await api(`/offers/${id}/applications`, {
        method: 'POST',
        body: { coverLetter: String(data.coverLetter || '').trim() },
      });
      message = 'Postulación enviada correctamente';
      break;
    case 'decision-application':
      await api(`/applications/${id}/decision`, {
        method: 'PATCH',
        body: {
          status: data.status,
          notes: String(data.notes || '').trim(),
        },
      });
      message = 'Postulación actualizada';
      break;
    case 'approve-application':
      await api(`/applications/${id}/approve`, {
        method: 'POST',
        body: {
          academicTutorId: number(data.academicTutorId),
          businessTutorId: number(data.businessTutorId),
          startDate: data.startDate || '',
          endDate: data.endDate || '',
        },
      });
      message = 'Pasantía formalizada con tutores asignados';
      break;
    case 'withdraw-application':
      await api(`/applications/${id}/withdraw`, { method: 'PATCH' });
      message = 'Postulación retirada';
      break;
    case 'create-user':
      await api('/users', {
        method: 'POST',
        body: withoutEmpty({
          role: form.dataset.role,
          fullName: String(data.fullName || '').trim(),
          email: String(data.email || '').trim(),
          password: String(data.password || ''),
          phone: String(data.phone || '').trim(),
          department: String(data.department || '').trim(),
          position: String(data.position || '').trim(),
          companyId: data.companyId ? number(data.companyId) : undefined,
        }),
      });
      message = 'Cuenta creada correctamente';
      break;
    case 'verify-company':
      await api(`/companies/${id}/verify`, {
        method: 'PATCH',
        body: { verified: form.dataset.verified === '1' },
      });
      message = form.dataset.verified === '1' ? 'Empresa verificada' : 'Verificación retirada';
      break;
    case 'toggle-user':
      await api(`/users/${id}/active`, {
        method: 'PATCH',
        body: { active: form.dataset.active === '1' },
      });
      message = form.dataset.active === '1' ? 'Cuenta activada' : 'Cuenta desactivada';
      break;
    case 'add-hours':
      await api(`/internships/${id}/hours`, {
        method: 'POST',
        body: {
          logDate: data.logDate,
          hours: number(data.hours),
          description: String(data.description || '').trim(),
        },
      });
      message = 'Horas registradas. Pendientes de validación.';
      break;
    case 'review-hour':
      await api(`/internships/${id}/hours/${form.dataset.log}`, {
        method: 'PATCH',
        body: {
          status: data.status,
          notes: String(data.notes || '').trim(),
        },
      });
      message = data.status === 'validada' ? 'Horas validadas' : 'Registro rechazado';
      break;
    case 'save-evaluation':
      await api(`/internships/${id}/evaluations`, {
        method: 'POST',
        body: {
          score: number(data.score),
          comments: String(data.comments || '').trim(),
        },
      });
      message = 'Evaluación registrada';
      break;
    case 'finalize-internship':
      await api(`/internships/${id}/finalize`, { method: 'PATCH' });
      message = 'Pasantía finalizada y constancia emitida';
      break;
    case 'cancel-internship':
      await api(`/internships/${id}/cancel`, {
        method: 'PATCH',
        body: { reason: String(data.reason || '').trim() },
      });
      message = 'Pasantía cancelada';
      break;
    case 'reassign-tutors':
      await api(`/internships/${id}/tutors`, {
        method: 'PATCH',
        body: {
          academicTutorId: number(data.academicTutorId),
          businessTutorId: number(data.businessTutorId),
        },
      });
      message = 'Tutores reasignados correctamente';
      break;
    case 'profile-form': {
      const body = {
        fullName: String(data.fullName || '').trim(),
        phone: String(data.phone || '').trim(),
      };
      if (state.me.role === 'estudiante') {
        body.ci = String(data.ci || '').trim();
        body.career = String(data.career || '').trim();
        body.semester = data.semester === '' ? null : number(data.semester);
        body.creditsApproved = data.creditsApproved === '' ? null : number(data.creditsApproved);
      }
      if (state.me.role === 'empresa') {
        body.companyName = String(data.companyName || '').trim();
        body.rif = String(data.rif || '').trim();
        body.sector = String(data.sector || '').trim();
        body.address = String(data.address || '').trim();
        body.contactName = String(data.contactName || '').trim();
        body.contactPhone = String(data.contactPhone || '').trim();
        body.website = String(data.website || '').trim();
      }
      if (state.me.role === 'tutor_academico') {
        body.department = String(data.department || '').trim();
      }
      if (state.me.role === 'tutor_empresarial') {
        body.position = String(data.position || '').trim();
      }
      const updated = await api('/users/profile', { method: 'PUT', body });
      state.me = updated;
      message = 'Perfil actualizado correctamente';
      break;
    }
    case 'create-business-tutor':
      await api('/companies/me/tutors', {
        method: 'POST',
        body: {
          fullName: String(data.fullName || '').trim(),
          email: String(data.email || '').trim(),
          password: String(data.password || ''),
          phone: String(data.phone || '').trim(),
          position: String(data.position || '').trim(),
        },
      });
      message = 'Tutor empresarial creado correctamente';
      break;
    case 'toggle-business-tutor':
      await api(`/companies/me/tutors/${id}/active`, {
        method: 'PATCH',
        body: { active: form.dataset.active === '1' },
      });
      message = form.dataset.active === '1' ? 'Tutor activado' : 'Tutor desactivado';
      break;
    default:
      return;
  }

  toast(message);
  if (name !== 'profile-form') closeModal();
  requestRefresh();

  if (['add-hours', 'review-hour', 'save-evaluation', 'finalize-internship', 'cancel-internship', 'reassign-tutors'].includes(name)) {
    await runOpener(() => openInternshipDetail(id));
  }
}

export async function handleForm(event) {
  const form = event.target.closest('[data-form]');
  if (!form) return;
  event.preventDefault();
  const name = form.dataset.form;
  if (['offer-filters', 'application-filters', 'internship-filters'].includes(name)) {
    await submitFilters(form);
    return;
  }

  setBusy(form, true);
  try {
    await submitAction(form);
  } catch (error) {
    toast(formatError(error), 'error');
  } finally {
    setBusy(form, false);
  }
}