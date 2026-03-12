import { Router, Request, Response, NextFunction } from 'express';
import { Op } from 'sequelize';
import { Book, Author, User, Liste } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { q } = req.query as { q?: string };

  if (!q || q.trim().length === 0) {
    res.status(400).json({ status: 'Error', message: 'Query parameter q is required.' });
    return;
  }

  const term = `%${q.trim()}%`;

  try {
    const [books, users] = await Promise.all([
      Book.findAll({
        where: { title: { [Op.like]: term } },
        include: [{ model: Author, attributes: ['name'] }],
        limit: 20,
      }),
      User.findAll({
        where: { username: { [Op.like]: term } },
        attributes: ['user_id', 'username', 'email'],
        limit: 10,
      }),
    ]);

    res.json({ status: 'OK', books, users });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/books', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { q } = req.query as { q?: string };

  if (!q || q.trim().length === 0) {
    res.status(400).json({ status: 'Error', message: 'Query parameter q is required.' });
    return;
  }

  const term = `%${q.trim()}%`;

  try {
    const books = await Book.findAll({
      where: { title: { [Op.like]: term } },
      include: [{ model: Author, attributes: ['name'] }],
      limit: 20,
    });
    res.json({ status: 'OK', books });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/users', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { q } = req.query as { q?: string };

  if (!q || q.trim().length === 0) {
    res.status(400).json({ status: 'Error', message: 'Query parameter q is required.' });
    return;
  }

  const term = `%${q.trim()}%`;

  try {
    const users = await User.findAll({
      where: { username: { [Op.like]: term } },
      attributes: ['user_id', 'username', 'email'],
      limit: 10,
    });
    res.json({ status: 'OK', users });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/lists', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { q } = req.query as { q?: string };

  if (!q || q.trim().length === 0) {
    res.status(400).json({ status: 'Error', message: 'Query parameter q is required.' });
    return;
  }

  const term = `%${q.trim()}%`;

  try {
    const lists = await Liste.findAll({
      where: { title: { [Op.like]: term } },
      include: [{ model: User, attributes: ['username'] }],
      limit: 20,
    });
    res.json({ status: 'OK', lists });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
