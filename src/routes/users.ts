import { Router, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import { User, Follow } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';
import { BCRYPT_ROUNDS } from '../constants';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/users
 * Auth: required
 * Returns: 200 { status: 'OK', users: User[] } — password_hash excluded
 */
router.get('/', async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const users = await User.findAll({ attributes: { exclude: ['password_hash'] } });
    res.json({ status: 'OK', users });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/users/:id
 * Auth: required
 * Params: { id: number }
 * Returns: 200 { status: 'OK', user: User & { followersCount: number } } — password_hash excluded
 * Errors: 404 user not found
 */
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = await User.findByPk(req.params['id'], {
      attributes: { exclude: ['password_hash'] },
    });

    if (!user) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }

    const followersCount = await Follow.count({ where: { followed_id: user.user_id } });
    res.json({ status: 'OK', user: { ...user.toJSON(), followersCount } });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * PUT /api/users/:id
 * Auth: required (own account or Admin)
 * Params: { id: number }
 * Body: { username?: string, email?: string, currentPassword?: string, newPassword?: string }
 * Returns: 200 { status: 'OK', message: string }
 * Errors: 400 no changes | 400 missing currentPassword when newPassword supplied |
 *         400 incorrect currentPassword | 403 forbidden | 404 user not found
 */
router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const caller = req.decoded!;
  const targetId = Number(req.params['id']);

  if (caller.id !== targetId && !caller.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  const { username, email, currentPassword, newPassword } = req.body as {
    username?: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  };

  try {
    const user = await User.findByPk(targetId);
    if (!user) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }

    const updates: Record<string, unknown> = {};
    if (username) updates['username'] = username;
    if (email) updates['email'] = email;

    if (newPassword) {
      if (!currentPassword) {
        res.status(400).json({ status: 'Error', message: 'Current password is required to set a new password.' });
        return;
      }
      const valid = await bcrypt.compare(currentPassword, (user as unknown as { password_hash: string }).password_hash);
      if (!valid) {
        res.status(400).json({ status: 'Error', message: 'Current password is incorrect.' });
        return;
      }
      updates['password_hash'] = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ status: 'Error', message: 'No changes provided.' });
      return;
    }

    await User.update(updates, { where: { user_id: targetId } });
    res.json({ status: 'OK', message: 'Profile updated successfully.' });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/users/:id/goal
 * Auth: required
 * Params: { id: number }
 * Returns: 200 { status: 'OK', reading_goal: number | null }
 * Errors: 404 user not found
 */
router.get('/:id/goal', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const user = await User.findByPk(Number(req.params['id']), {
      attributes: ['reading_goal'],
    });
    if (!user) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }
    res.json({ status: 'OK', reading_goal: user.reading_goal ?? null });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * PUT /api/users/:id/goal
 * Auth: required (own account only)
 * Params: { id: number }
 * Body: { reading_goal: number | null }
 * Returns: 200 { status: 'OK', reading_goal: number | null }
 * Errors: 400 invalid value | 403 forbidden | 404 user not found
 */
router.put('/:id/goal', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const caller = req.decoded!;
  const targetId = Number(req.params['id']);

  if (caller.id !== targetId) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  const { reading_goal } = req.body as { reading_goal: number | null };

  if (reading_goal !== null && reading_goal !== undefined) {
    const val = Number(reading_goal);
    if (!Number.isInteger(val) || val < 1 || val > 10000) {
      res.status(400).json({ status: 'Error', message: 'reading_goal must be an integer between 1 and 10000, or null.' });
      return;
    }
  }

  try {
    const user = await User.findByPk(targetId);
    if (!user) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }
    await user.update({ reading_goal: reading_goal ?? null });
    res.json({ status: 'OK', reading_goal: user.reading_goal });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/users/:id
 * Auth: required (own account or Admin)
 * Params: { id: number }
 * Returns: 200 { status: 'OK', affectedRows: number }
 * Errors: 403 forbidden
 */
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const caller = req.decoded!;
  const targetId = Number(req.params['id']);

  if (caller.id !== targetId && !caller.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  try {
    const deleted = await User.destroy({ where: { user_id: targetId } });
    res.json({ status: 'OK', affectedRows: deleted });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
