import { AppError } from './errors.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(422, 'Datos inválidos. Revisa los campos enviados.', details));
    }
    req[source] = result.data;
    return next();
  };
}