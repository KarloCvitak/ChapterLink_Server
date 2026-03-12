import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User, Role, UserRole } from '../models';
import config from '../config';

const router = Router();

const BCRYPT_ROUNDS = 12;

/** Detects legacy SHA-256 hash so existing users can still log in during migration */
const isBcryptHash = (hash: string): boolean =>
  hash.startsWith('$2b$') || hash.startsWith('$2a$');

router.post('/register', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

router.post('/login', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
    const token = jwt.sign(
      { id: user.user_id, email: user.email, roles },
      config.secret,
      { expiresIn: '24h' }
    );

    res.json({ status: 'OK', token });
  } catch (e: unknown) {
    next(e);
  }
});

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
