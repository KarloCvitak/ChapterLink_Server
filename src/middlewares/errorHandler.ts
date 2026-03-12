import { Request, Response, NextFunction } from 'express';

const isDev = process.env['NODE_ENV'] !== 'production';

/**
 * Centralized Express error-handling middleware.
 *
 * Must be registered AFTER all routes in server.ts so Express routes errors here
 * via `next(err)` calls in route handlers.
 *
 * Behaviour:
 * - Always logs `[ERROR] METHOD /path - message` to stderr.
 * - In development (NODE_ENV !== 'production'): also logs the full stack trace
 *   and returns the real error message in the JSON response.
 * - In production: returns a generic message so internal details are not leaked
 *   to clients (e.g. raw SQL errors, file paths).
 */
export const errorHandler = (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;

  console.error(`[ERROR] ${req.method} ${req.path} - ${message}`);
  if (isDev && stack) {
    console.error(stack);
  }

  res.status(500).json({
    status: 'Error',
    message: isDev ? message : 'Internal server error.',
  });
};
