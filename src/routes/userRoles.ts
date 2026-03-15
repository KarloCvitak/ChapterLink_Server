import { Router, Response, NextFunction } from 'express';
import { UserRole, User, Role } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/user_roles
 * Auth: required
 * Query: { limit?: number (max 100, default 50), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', userRoles: UserRole[], total: number } — includes User (username, email) and Role (role_name)
 */
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 50), 100);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await UserRole.findAndCountAll({
      include: [
        { model: User, attributes: ['username', 'email'] },
        { model: Role, attributes: ['role_name'] },
      ],
      limit,
      offset,
    });
    res.json({ status: 'OK', userRoles: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/user_roles
 * Auth: required (Admin only)
 * Body: { user_id: number, role_id: number }
 * Returns: 201 { status: 'OK', userRole } if created, 200 if already assigned
 * Errors: 400 missing fields | 403 not Admin
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (!req.decoded!.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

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

/**
 * DELETE /api/user_roles/user/:userId/role/:roleId
 * Auth: required (Admin only)
 * Params: { userId: number, roleId: number }
 * Returns: 200 { status: 'OK' }
 * Errors: 403 not Admin | 404 assignment not found
 */
router.delete('/user/:userId/role/:roleId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (!req.decoded!.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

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

/**
 * GET /api/user_roles/user/:userId
 * Auth: required
 * Params: { userId: number }
 * Returns: 200 { status: 'OK', roles: { role_id, role_name }[] }
 */
router.get('/user/:userId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userRoles = await UserRole.findAll({
      where: { user_id: Number(req.params['userId']) },
      include: [{ model: Role, attributes: ['role_id', 'role_name'] }],
    });
    // Return a flat roles array so the frontend can check r.role_name directly
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const roles = userRoles.map((ur: any) => ur.Role).filter(Boolean);
    res.json({ status: 'OK', roles });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/user_roles/:id
 * Auth: required
 * Params: { id: number } — user_role_id
 * Returns: 200 { status: 'OK', userRole } — includes User (username, email) and Role (role_name)
 * Errors: 404 not found
 */
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

/**
 * DELETE /api/user_roles/:id
 * Auth: required (Admin only)
 * Params: { id: number } — user_role_id
 * Returns: 200 { status: 'OK' }
 * Errors: 403 not Admin | 404 not found
 */
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (!req.decoded!.roles?.includes('Admin')) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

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
