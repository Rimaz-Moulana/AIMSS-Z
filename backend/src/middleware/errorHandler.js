import { ZodError } from 'zod';

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      type: 'https://httpstatuses.com/400',
      title: 'Validation Error',
      status: 400,
      detail: 'One or more fields failed validation',
      errors: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      type: 'https://httpstatuses.com/409',
      title: 'Conflict',
      status: 409,
      detail: 'A record with this unique value already exists',
    });
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      type: 'https://httpstatuses.com/404',
      title: 'Not Found',
      status: 404,
      detail: 'Requested record was not found',
    });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[API Error]', err);
  }

  return res.status(status).json({
    type: `https://httpstatuses.com/${status}`,
    title: err.title || (status >= 500 ? 'Internal Server Error' : 'Request Error'),
    status,
    detail: err.message || 'An unexpected error occurred',
  });
}
