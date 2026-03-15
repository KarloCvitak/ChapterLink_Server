import { Router, Response, NextFunction } from 'express';
import { fn, col, literal } from 'sequelize';
import { Like, User, Review, Book } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/likes
 * Auth: required
 * Query: { limit?: number (max 100, default 50), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', likes: Like[], total: number } — includes User (username) and Review
 */
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 50), 100);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await Like.findAndCountAll({
      include: [
        { model: User, attributes: ['username'] },
        { model: Review },
      ],
      limit,
      offset,
    });
    res.json({ status: 'OK', likes: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/likes
 * Auth: required (caller must be the liker — user_id must match token)
 * Body: { critic_id: number, user_id: number }
 * Returns: 201 { status: 'OK', insertId: number }
 * Errors: 403 user_id mismatch | 500 duplicate like (DB unique constraint)
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { critic_id, user_id } = req.body as { critic_id: number; user_id: number };

  if (req.decoded!.id !== user_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot like on behalf of another user.' });
    return;
  }

  try {
    const like = await Like.create({ critic_id, user_id });
    res.status(201).json({ status: 'OK', insertId: like.like_id });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/likes/top-critics
 * Auth: required
 * Returns: 200 { status: 'OK', likes: LikeCount[] } — top 5 most-liked reviews.
 *   Each entry: { critic_id, like_count, Review: { review_text, Book }, User: { username } }
 */
router.get('/top-critics', async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

/**
 * GET /api/likes/critic/:critic_id
 * Auth: required
 * Params: { critic_id: number }
 * Returns: 200 { status: 'OK', likes: Like[] } — includes User (username)
 */
router.get('/critic/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

/**
 * DELETE /api/likes/critic/:critic_id
 * Auth: required
 * Params: { critic_id: number }
 * Returns: 200 { status: 'OK', message: string }
 * Note: removes ALL likes on this review regardless of who created them.
 */
router.delete('/critic/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    await Like.destroy({ where: { critic_id: Number(req.params['critic_id']) } });
    res.json({ status: 'OK', message: 'Likes for review deleted.' });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/likes/user/:userId
 * Auth: required
 * Params: { userId: number }
 * Query: { limit?: number (max 50, default 10), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', reviews: Review[], total: number }
 *   Returns the Review objects (not Like objects) for reviews liked by the user.
 *   Includes Book and User (reviewer username). Ordered newest like first.
 */
router.get('/user/:userId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 10), 50);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await Like.findAndCountAll({
      where: { user_id: Number(req.params['userId']) },
      include: [
        {
          model: Review,
          include: [
            { model: Book },
            { model: User, attributes: ['username'] },
          ],
        },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
      distinct: true,
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const reviews = rows.map((l: any) => l.Review).filter(Boolean);
    res.json({ status: 'OK', reviews, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/likes/:critic_id/:user_id
 * Auth: required (caller must own the like — user_id must match token)
 * Params: { critic_id: number, user_id: number }
 * Returns: 200 { status: 'OK', message: string }
 * Errors: 403 user_id mismatch | 404 like not found
 */
router.delete('/:critic_id/:user_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (req.decoded!.id !== Number(req.params['user_id'])) {
    res.status(403).json({ status: 'Error', message: 'Cannot remove likes on behalf of another user.' });
    return;
  }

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

/**
 * GET /api/likes/:id
 * Auth: required
 * Params: { id: number }
 * Returns: 200 { status: 'OK', like: Like } — includes User (username) and Review
 * Errors: 404 like not found
 */
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

/**
 * DELETE /api/likes/:id
 * Auth: required
 * Params: { id: number } — like_id
 * Returns: 200 { status: 'OK', message: string }
 * Errors: 404 like not found
 */
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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
