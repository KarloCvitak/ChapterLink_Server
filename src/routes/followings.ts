import { Router, Request, Response, NextFunction } from 'express';
import { Follow, Review, User, Book } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const followings = await Follow.findAll();
    res.json({ status: 'OK', followings });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { follower_id, followed_id } = req.body as { follower_id: number; followed_id: number };
  try {
    const [newFollow, created] = await Follow.findOrCreate({ where: { follower_id, followed_id } });
    res.status(created ? 201 : 200).json({ status: 'OK', insertId: newFollow.follow_id });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { follower_id, followed_id } = req.body as { follower_id: number; followed_id: number };
  try {
    const result = await Follow.destroy({ where: { follower_id, followed_id } });
    res.json({ status: 'OK', affectedRows: result });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/followers/:user_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  try {
    const follows = await Follow.findAll({
      where: { followed_id: user_id },
      include: [{ model: User, as: 'Follower', attributes: ['user_id', 'username'] }],
    });
    const seen = new Set<number>();
    const followers = follows.map((f: any) => f.Follower).filter((u: any) => u && !seen.has(u.user_id) && seen.add(u.user_id));
    res.json({ status: 'OK', followers });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/following/:user_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  try {
    const follows = await Follow.findAll({
      where: { follower_id: user_id },
      include: [{ model: User, as: 'Followed', attributes: ['user_id', 'username'] }],
    });
    const seen = new Set<number>();
    const following = follows.map((f: any) => f.Followed).filter((u: any) => u && !seen.has(u.user_id) && seen.add(u.user_id));
    res.json({ status: 'OK', following });
  } catch (e: unknown) {
    next(e);
  }
});

// BUG-B03 fixed: /check/... registered BEFORE /:user_id
router.get('/check/:followerId/:followedId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

router.get('/:user_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id } = req.params;
  try {
    const followedUsers = await Follow.findAll({
      where: { follower_id: user_id },
      attributes: ['followed_id'],
    });

    if (followedUsers.length === 0) {
      res.json({ status: 'OK', reviews: [] });
      return;
    }

    const followedUserIds = followedUsers.map((f) => f.followed_id);

    const reviews = await Review.findAll({
      where: { user_id: followedUserIds },
      include: [
        { model: User, attributes: ['username'] },
        { model: Book },
      ],
      order: [['created_at', 'DESC']],
    });

    res.json({ status: 'OK', reviews });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
