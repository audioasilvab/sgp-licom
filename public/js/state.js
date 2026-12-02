export const state = {
  me: null,
  route: '',
  params: new URLSearchParams(),
  offerFilters: { q: '', status: '', modality: '' },
  applicationFilters: { q: '', status: '' },
  internshipFilters: { q: '', status: '' },
  renderToken: 0,
};

const refreshBus = new EventTarget();

export function requestRefresh() {
  refreshBus.dispatchEvent(new Event('refresh'));
}

export function onRefresh(handler) {
  refreshBus.addEventListener('refresh', handler);
}