import { Router, Request, Response, NextFunction } from 'express';
import { Comment, User } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const comments = await Comment.findAll({
      include: [{ model: User, attributes: ['username'] }],
    });
    res.json({ status: 'OK', comments });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { critic_id, user_id, comment_text } = req.body as {
    critic_id: number;
    user_id: number;
    comment_text: string;
  };

  if (!critic_id || !user_id || !comment_text) {
    res.status(400).json({ status: 'Error', message: 'critic_id, user_id and comment_text are required.' });
    return;
  }

  try {
    const comment = await Comment.create({ critic_id, user_id, comment_text });
    // Return with User so the frontend can immediately render username
    const full = await Comment.findByPk(comment.comment_id, {
      include: [{ model: User, attributes: ['username'] }],
    });
    res.status(201).json({ status: 'OK', comment: full });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific sub-path must be registered before /:id
router.get('/critics/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const comments = await Comment.findAll({
      where: { critic_id: Number(req.params['critic_id']) },
      include: [{ model: User, attributes: ['username'] }],
      order: [['created_at', 'DESC']],
    });
    res.json({ status: 'OK', comments });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const comment = await Comment.findByPk(req.params['id'], {
      include: [{ model: User, attributes: ['username'] }],
    });
    if (!comment) {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
      return;
    }
    res.json({ status: 'OK', comment });
  } catch (e: unknown) {
    next(e);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { comment_text } = req.body as { comment_text?: string };
  if (!comment_text) {
    res.status(400).json({ status: 'Error', message: 'comment_text is required.' });
    return;
  }

  try {
    const [updatedRows] = await Comment.update(
      { comment_text },
      { where: { comment_id: Number(req.params['id']) } }
    );
    if (updatedRows > 0) {
      res.json({ status: 'OK', message: 'Comment updated successfully.' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Comment.destroy({ where: { comment_id: Number(req.params['id']) } });
    if (deleted > 0) {
      res.json({ status: 'OK', message: 'Comment deleted successfully.' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
