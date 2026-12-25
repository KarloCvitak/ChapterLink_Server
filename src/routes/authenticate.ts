import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { createSigner } from 'fast-jwt';
import { User, Role, UserRole } from '../models';
import config from '../config';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';
import { createRateLimit } from '../middlewares/rateLimit';
import { BCRYPT_ROUNDS } from '../constants';

const router = Router();

const loginLimiter      = createRateLimit(10, 15 * 60 * 1000);  // 10 req / 15 min
const registerLimiter   = createRateLimit(5,  60 * 60 * 1000);  // 5 req / hour
const impersonateLimiter = createRateLimit(10, 15 * 60 * 1000); // 10 req / 15 min

const signAccessToken = createSigner({
  key: config.secret,
  algorithm: 'HS256',
  expiresIn: '24h',
});
const signImpersonationToken = createSigner({
  key: config.secret,
  algorithm: 'HS256',
  expiresIn: '2h',
});

/** Detects legacy SHA-256 hash so existing users can still log in during migration */
const isBcryptHash = (hash: string): boolean =>
  hash.startsWith('$2b$') || hash.startsWith('$2a$');

/**
 * POST /api/authenticate/register
 * Auth: none | Rate limit: 5 req / hour per IP
 * Body: { username: string, email: string, password: string }
 * Returns: 201 { status: 'OK', insertId: number }
 * Errors: 400 missing fields | 500 DB error (e.g. duplicate email/username)
 */
router.post('/register', registerLimiter, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { username, email, password } = req.body as {
    username: string;
    email: string;
    password: string;
  };

  if (!username || !email || !password) {
    res.status(400).json({ status: 'Error', message: 'username, email and password are required.' });
    return;
  }

  try {
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const newUser = await User.create({ username, email, password_hash });

    const defaultRole = await Role.findOne({ where: { role_name: 'User' } });
    if (defaultRole) {
      await UserRole.create({ user_id: newUser.user_id, role_id: defaultRole.role_id });
    }

    res.status(201).json({ status: 'OK', insertId: newUser.user_id });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/authenticate/login
 * Auth: none | Rate limit: 10 req / 15 min per IP
 * Body: { email: string, password: string }
 * Returns: 200 { status: 'OK', token: string } — JWT valid for 24 h
 * Errors: 400 missing fields | 401 invalid credentials
 * Note: transparently upgrades legacy SHA-256 hashes to bcrypt on first successful login.
 */
router.post('/login', loginLimiter, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { email, password } = req.body as { email: string; password: string };

  if (!email || !password) {
    res.status(400).json({ status: 'Error', message: 'email and password are required.' });
    return;
  }

  try {
    const user = await User.findOne({
      where: { email },
      include: [{ model: Role, through: { attributes: [] } }],
    });

    if (!user) {
      res.status(401).json({ status: 'Error', message: 'Invalid credentials.' });
      return;
    }

    let isValid = false;

    if (isBcryptHash(user.password_hash)) {
      // Modern bcrypt comparison
      isValid = await bcrypt.compare(password, user.password_hash);
    } else {
      // Legacy SHA-256 — compare then upgrade the stored hash
      const sha256 = crypto.createHash('sha256').update(password).digest('hex');
      isValid = user.password_hash === sha256;
      if (isValid) {
        const newHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
        await user.update({ password_hash: newHash });
      }
    }

    if (!isValid) {
      res.status(401).json({ status: 'Error', message: 'Invalid credentials.' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const roles = ((user as any).Roles ?? []).map((r: Role) => r.role_name) as string[];
    const token = signAccessToken({ id: user.user_id, email: user.email, roles });

    res.json({ status: 'OK', token });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/authenticate/impersonate
 * Auth: required (Admin role) | Rate limit: 10 req / 15 min per IP
 * Body: { target_user_id: number }
 * Returns: 200 { status: 'OK', token: string, username: string } — JWT valid for 2 h, contains impersonatedBy field
 * Errors: 400 missing target_user_id | 403 caller is not Admin | 404 target user not found
 * Note: every successful call is written to stderr as [AUDIT] for traceability.
 */
router.post('/impersonate', impersonateLimiter, verifyToken, async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const caller = req.decoded!;

  if (!caller.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  const { target_user_id } = req.body as { target_user_id: number };
  if (!target_user_id) {
    res.status(400).json({ status: 'Error', message: 'target_user_id is required.' });
    return;
  }

  try {
    const target = await User.findByPk(target_user_id, {
      include: [{ model: Role, through: { attributes: [] } }],
    });

    if (!target) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const roles = ((target as any).Roles ?? []).map((r: Role) => r.role_name) as string[];
    const token = signImpersonationToken({
      id: target.user_id,
      email: target.email,
      roles,
      impersonatedBy: caller.id,
    });

    console.warn(`[AUDIT] impersonate: admin user_id=${caller.id} (${caller.email}) impersonated user_id=${target.user_id} (${target.email}) at ${new Date().toISOString()}`);
    res.json({ status: 'OK', token, username: target.username });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/authenticate/check-username-email
 * Auth: none
 * Body: { username?: string, email?: string }
 * Returns: 200 { usernameInUse: boolean, emailInUse: boolean }
 */
router.post('/check-username-email', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { username, email } = req.body as { username: string; email: string };

  try {
    const [usernameCount, emailCount] = await Promise.all([
      User.count({ where: { username } }),
      User.count({ where: { email } }),
    ]);

    res.json({ usernameInUse: usernameCount > 0, emailInUse: emailCount > 0 });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
