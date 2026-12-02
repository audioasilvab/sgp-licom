import { config } from '../config.js';
import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, `Ruta no encontrada: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { message: err.message, details: err.details || undefined },
    });
  }

  if (err?.name === 'ZodError') {
    return res.status(422).json({
      error: {
        message: 'Datos inválidos',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
  }

  const message = String(err?.message || '');
  if (message.includes('UNIQUE constraint failed')) {
    return res.status(409).json({
      error: { message: 'Ya existe un registro con esos datos (valor duplicado)' },
    });
  }
  if (message.includes('FOREIGN KEY constraint failed')) {
    return res.status(409).json({
      error: { message: 'La operación viola una relación entre registros' },
    });
  }
  if (message.includes('CHECK constraint failed')) {
    return res.status(422).json({
      error: { message: 'Los datos no cumplen una regla de negocio del sistema' },
    });
  }

  if (!config.isProduction) console.error(err);

  return res.status(500).json({
    error: {
      message: 'Error interno del servidor',
      details: config.isProduction ? undefined : message,
    },
  });
}