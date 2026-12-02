import { config } from '../config.js';
import { getUserById } from '../services/users.service.js';
import { verifyToken } from '../utils/security.js';
import { forbidden, unauthorized } from '../utils/errors.js';

function extractToken(req) {
  const cookieToken = req.cookies?.[config.cookieName];
  if (cookieToken) return cookieToken;
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return null;
}

export function authenticate(req, _res, next) {
  const token = extractToken(req);
  if (!token) throw unauthorized('Debes iniciar sesión para continuar');

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw unauthorized('La sesión expiró o no es válida. Inicia sesión nuevamente.');
  }

  const user = getUserById(payload.sub);
  if (!user) throw unauthorized('La cuenta no existe');
  if (!user.active) throw forbidden('La cuenta se encuentra desactivada');

  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) {
      throw forbidden('Tu rol no tiene permisos para esta operación');
    }
    next();
  };
}