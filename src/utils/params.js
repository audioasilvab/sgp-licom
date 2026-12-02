import { badRequest } from './errors.js';

export function parseId(value, label = 'identificador') {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw badRequest(`El ${label} no es válido`);
  }
  return number;
}

export function toSqlDate(value) {
  return value ? String(value).slice(0, 10) : null;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}