import { Router, Request, Response, NextFunction } from 'express';
import { UserRole, User, Role } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRoles = await UserRole.findAll({
      include: [
        { model: User, attributes: ['username', 'email'] },
        { model: Role, attributes: ['role_name'] },
      ],
    });
    res.json({ status: 'OK', userRoles });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, role_id } = req.body as { user_id: number; role_id: number };

  if (!user_id || !role_id) {
    res.status(400).json({ status: 'Error', message: 'user_id and role_id are required.' });
    return;
  }

  try {
    const [userRole, created] = await UserRole.findOrCreate({
      where: { user_id, role_id },
      defaults: { user_id, role_id },
    });
    res.status(created ? 201 : 200).json({ status: 'OK', userRole });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific paths before /:id
router.delete('/user/:userId/role/:roleId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await UserRole.destroy({
      where: { user_id: Number(req.params['userId']), role_id: Number(req.params['roleId']) },
    });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'UserRole not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/user/:userId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRoles = await UserRole.findAll({
      where: { user_id: Number(req.params['userId']) },
      include: [{ model: Role, attributes: ['role_name'] }],
    });
    res.json({ status: 'OK', userRoles });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRole = await UserRole.findByPk(req.params['id'], {
      include: [
        { model: User, attributes: ['username', 'email'] },
        { model: Role, attributes: ['role_name'] },
      ],
    });
    if (!userRole) {
      res.status(404).json({ status: 'Error', message: 'UserRole not found.' });
      return;
    }
    res.json({ status: 'OK', userRole });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await UserRole.destroy({ where: { user_role_id: Number(req.params['id']) } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'UserRole not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
