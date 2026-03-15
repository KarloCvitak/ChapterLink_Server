import { Request, Response, NextFunction } from 'express';

interface WindowEntry {
  count: number;
  resetAt: number;
}

/**
 * Returns a simple in-memory sliding-window rate-limit middleware.
 *
 * @param maxRequests - Maximum number of requests allowed per window per IP.
 * @param windowMs    - Window duration in milliseconds.
 */
export function createRateLimit(maxRequests: number, windowMs: number) {
  const store = new Map<string, WindowEntry>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = store.get(key);

    if (!entry || now > entry.resetAt) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    entry.count += 1;

    if (entry.count > maxRequests) {
      console.warn(`[RATE-LIMIT] ${req.method} ${req.path} blocked for IP ${key}`);
      res.status(429).json({ status: 'Error', message: 'Too many requests. Please try again later.' });
      return;
    }

    next();
  };
}
