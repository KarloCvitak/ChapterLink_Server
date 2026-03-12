import { Router, Request, Response, NextFunction } from 'express';
import { Liste, BookList, Book, User } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lists = await Liste.findAll({
      include: [{ model: User, attributes: ['username'] }],
    });
    res.json({ status: 'OK', lists });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, title, description } = req.body as {
    user_id: number;
    title: string;
    description?: string;
  };

  if (!user_id || !title) {
    res.status(400).json({ status: 'Error', message: 'user_id and title are required.' });
    return;
  }

  try {
    const list = await Liste.create({ user_id, title, description });
    res.status(201).json({ status: 'OK', list });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific paths before /:id
router.get('/user/:userId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const lists = await Liste.findAll({
      where: { user_id: Number(req.params['userId']) },
      include: [
        {
          model: BookList,
          include: [{ model: Book }],
        },
      ],
    });
    res.json({ status: 'OK', lists });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const list = await Liste.findByPk(req.params['id'], {
      include: [
        { model: User, attributes: ['username'] },
        {
          model: BookList,
          include: [{ model: Book }],
        },
      ],
    });
    if (!list) {
      res.status(404).json({ status: 'Error', message: 'List not found.' });
      return;
    }
    res.json({ status: 'OK', list });
  } catch (e: unknown) {
    next(e);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { title, description } = req.body as { title?: string; description?: string };
  try {
    const list = await Liste.findByPk(req.params['id']);
    if (!list) {
      res.status(404).json({ status: 'Error', message: 'List not found.' });
      return;
    }
    await list.update({
      title: title ?? list.title,
      description: description ?? list.description,
    });
    res.json({ status: 'OK', list });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Liste.destroy({ where: { list_id: Number(req.params['id']) } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'List not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
