import { Router, Response, NextFunction } from 'express';
import { Follow, Review, User, Book } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/followings
 * Auth: required
 * Returns: 200 { status: 'OK', followings: Follow[] }
 */
router.get('/', async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const followings = await Follow.findAll();
    res.json({ status: 'OK', followings });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/followings
 * Auth: required (caller must be the follower — follower_id must match token)
 * Body: { follower_id: number, followed_id: number }
 * Returns: 201 { status: 'OK', insertId: number } if created, 200 if already following
 * Errors: 403 follower_id mismatch
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { follower_id, followed_id } = req.body as { follower_id: number; followed_id: number };

  if (req.decoded!.id !== follower_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot follow on behalf of another user.' });
    return;
  }

  try {
    const [newFollow, created] = await Follow.findOrCreate({ where: { follower_id, followed_id } });
    res.status(created ? 201 : 200).json({ status: 'OK', insertId: newFollow.follow_id });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/followings
 * Auth: required (caller must be the follower — follower_id must match token)
 * Body: { follower_id: number, followed_id: number }
 * Returns: 200 { status: 'OK', affectedRows: number }
 * Errors: 403 follower_id mismatch
 */
router.delete('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { follower_id, followed_id } = req.body as { follower_id: number; followed_id: number };

  if (req.decoded!.id !== follower_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot unfollow on behalf of another user.' });
    return;
  }

  try {
    const result = await Follow.destroy({ where: { follower_id, followed_id } });
    res.json({ status: 'OK', affectedRows: result });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/followings/followers/:user_id
 * Auth: required
 * Params: { user_id: number }
 * Returns: 200 { status: 'OK', followers: { user_id, username }[] }
 */
router.get('/followers/:user_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  try {
    const follows = await Follow.findAll({
      where: { followed_id: user_id },
      include: [{ model: User, as: 'Follower', attributes: ['user_id', 'username'] }],
    });
    const seen = new Set<number>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const followers = follows.map((f: any) => f.Follower).filter((u: any) => u && !seen.has(u.user_id) && seen.add(u.user_id));
    res.json({ status: 'OK', followers });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/followings/following/:user_id
 * Auth: required
 * Params: { user_id: number }
 * Returns: 200 { status: 'OK', following: { user_id, username }[] }
 */
router.get('/following/:user_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  try {
    const follows = await Follow.findAll({
      where: { follower_id: user_id },
      include: [{ model: User, as: 'Followed', attributes: ['user_id', 'username'] }],
    });
    const seen = new Set<number>();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const following = follows.map((f: any) => f.Followed).filter((u: any) => u && !seen.has(u.user_id) && seen.add(u.user_id));
    res.json({ status: 'OK', following });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/followings/check/:followerId/:followedId
 * Auth: required
 * Params: { followerId: number, followedId: number }
 * Returns: 200 { status: 'OK', isFollowing: boolean }
 */
router.get('/check/:followerId/:followedId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { followerId, followedId } = req.params;
  try {
    const follow = await Follow.findOne({
      where: { follower_id: followerId, followed_id: followedId },
    });
    res.json({ status: 'OK', isFollowing: !!follow });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/followings/:user_id
 * Auth: required
 * Params: { user_id: number }
 * Query: { limit?: number (max 50, default 20), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', reviews: Review[], total: number }
 *   Paginated reviews posted by users that user_id follows, ordered newest first.
 *   Includes User (username) and Book.
 */
router.get('/:user_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  const limit = Math.min(Number(req.query['limit'] ?? 20), 50);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const followedUsers = await Follow.findAll({
      where: { follower_id: user_id },
      attributes: ['followed_id'],
    });

    if (followedUsers.length === 0) {
      res.json({ status: 'OK', reviews: [], total: 0 });
      return;
    }

    const followedUserIds = followedUsers.map((f) => f.followed_id);

    const { count, rows } = await Review.findAndCountAll({
      where: { user_id: followedUserIds },
      include: [
        { model: User, attributes: ['username'] },
        { model: Book },
      ],
      order: [['created_at', 'DESC']],
      limit,
      offset,
      distinct: true,
    });

    res.json({ status: 'OK', reviews: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
