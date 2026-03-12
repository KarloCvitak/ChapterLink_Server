import { Router, Request, Response, NextFunction } from 'express';
import { fn, col, literal } from 'sequelize';
import { Like, User, Review, Book } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const likes = await Like.findAll({
      include: [
        { model: User, attributes: ['username'] },
        { model: Review },
      ],
    });
    res.json({ status: 'OK', likes });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { critic_id, user_id } = req.body as { critic_id: number; user_id: number };
  try {
    const like = await Like.create({ critic_id, user_id });
    res.status(201).json({ status: 'OK', insertId: like.like_id });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific paths first — before /:id or /:critic_id/:user_id
router.get('/top-critics', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const likes = await Like.findAll({
      attributes: ['critic_id', [fn('COUNT', col('critic_id')), 'like_count']],
      group: ['critic_id'],
      order: [[literal('like_count'), 'DESC']],
      limit: 5,
      include: [
        {
          model: Review,
          attributes: ['review_text'],
          include: [{ model: Book, attributes: ['title', 'google_books_id', 'cover_image'] }],
        },
        { model: User, attributes: ['username'] },
      ],
    });
    res.json({ status: 'OK', likes });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/critic/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const likes = await Like.findAll({
      where: { critic_id: Number(req.params['critic_id']) },
      include: [{ model: User, attributes: ['username'] }],
    });
    res.json({ status: 'OK', likes });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/critic/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await Like.destroy({ where: { critic_id: Number(req.params['critic_id']) } });
    res.json({ status: 'OK', message: 'Likes for review deleted.' });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:critic_id/:user_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Like.destroy({
      where: { critic_id: Number(req.params['critic_id']), user_id: Number(req.params['user_id']) },
    });
    if (deleted > 0) {
      res.json({ status: 'OK', message: 'Like deleted successfully.' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Like not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const like = await Like.findByPk(req.params['id'], {
      include: [
        { model: User, attributes: ['username'] },
        { model: Review },
      ],
    });
    if (!like) {
      res.status(404).json({ status: 'Error', message: 'Like not found.' });
      return;
    }
    res.json({ status: 'OK', like });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Like.destroy({ where: { like_id: Number(req.params['id']) } });
    if (deleted > 0) {
      res.json({ status: 'OK', message: 'Like deleted successfully.' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Like not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
