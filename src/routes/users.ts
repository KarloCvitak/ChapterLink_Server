import { Router, Request, Response, NextFunction } from 'express';
import { User, Follow } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const users = await User.findAll({ attributes: { exclude: ['password_hash'] } });
    res.json({ status: 'OK', users });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { username } = req.body as { username?: string };

  if (!username) {
    res.status(400).json({ status: 'Error', message: 'username is required.' });
    return;
  }

  try {
    const user = await User.findByPk(req.params['id']);
    if (!user) {
      res.status(404).json({ status: 'Error', message: 'User not found.' });
      return;
    }

    const [updatedRows] = await User.update({ username }, { where: { user_id: Number(req.params['id']) } });
    if (updatedRows > 0) {
      res.json({ status: 'OK', message: 'Username updated successfully.' });
    } else {
      res.status(400).json({ status: 'Error', message: 'No changes made.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await User.destroy({ where: { user_id: Number(req.params['id']) } });
    res.json({ status: 'OK', affectedRows: deleted });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
