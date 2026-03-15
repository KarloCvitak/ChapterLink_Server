import { Router, Response, NextFunction } from 'express';
import { Op } from 'sequelize';
import { Review, Book, User, UserBook, Like, Comment, Follow } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';
import { STATUS } from '../constants';

const router = Router();
router.use(verifyToken);

// All specific sub-paths registered BEFORE /:critic_id to avoid shadowing

/**
 * GET /api/reviews/googleBooks/:googleBooksId
 * Auth: required
 * Params: { googleBooksId: string }
 * Returns: 200 { status: 'OK', reviews: Review[] } — ordered newest first, includes User (username, user_id)
 * Errors: 404 book not found in local DB
 */
router.get('/googleBooks/:googleBooksId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const book = await Book.findOne({ where: { google_books_id: req.params['googleBooksId'] } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    const reviews = await Review.findAll({
      where: { book_id: book.book_id },
      include: [{ model: User, attributes: ['username', 'user_id'] }],
      order: [['created_at', 'DESC']],
    });
    res.json({ status: 'OK', reviews });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/reviews/book/:bookId
 * Auth: required
 * Params: { bookId: number } — internal book_id
 * Returns: 200 { status: 'OK', reviews: Review[] } — ordered newest first, includes User (username, user_id)
 */
router.get('/book/:bookId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const reviews = await Review.findAll({
      where: { book_id: Number(req.params['bookId']) },
      include: [{ model: User, attributes: ['username', 'user_id'] }],
      order: [['created_at', 'DESC']],
    });
    res.json({ status: 'OK', reviews });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/reviews/user/:userId
 * Auth: required
 * Params: { userId: number }
 * Query: { limit?: number (max 50, default 10), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', reviews: Review[], total: number } — includes Book, ordered newest first
 */
router.get('/user/:userId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 10), 50);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await Review.findAndCountAll({
      where: { user_id: Number(req.params['userId']) },
      include: [{ model: Book }],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });
    res.json({ status: 'OK', reviews: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/reviews
 * Auth: required (caller must be the reviewer — user_id must match token)
 * Body: { user_id: number, google_books_id: string, rating: number, review_text?: string }
 * Returns: 201 { status: 'OK', review: Review }
 * Errors: 400 missing fields | 400 book not found (must add to library first) | 403 user_id mismatch
 * Note: automatically upserts the UserBook status to 'Read' (status_id 2).
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, google_books_id, rating, review_text } = req.body as {
    user_id: number;
    google_books_id: string;
    rating: number;
    review_text?: string;
  };

  if (!user_id || !google_books_id || rating == null) {
    res.status(400).json({ status: 'Error', message: 'user_id, google_books_id and rating are required.' });
    return;
  }

  if (req.decoded!.id !== user_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot post reviews as another user.' });
    return;
  }

  try {
    // BUG-B08 fixed: no more placeholder book creation
    const book = await Book.findOne({ where: { google_books_id } });
    if (!book) {
      res.status(400).json({
        status: 'Error',
        message: 'Book not found. Add the book to your library before submitting a review.',
      });
      return;
    }

    // Upsert UserBook status to 'Read'
    const [userBook] = await UserBook.findOrCreate({
      where: { user_id, book_id: book.book_id },
      defaults: { user_id, book_id: book.book_id, status_id: STATUS.READ },
    });
    if (userBook.status_id !== STATUS.READ) {
      await userBook.update({ status_id: STATUS.READ });
    }

    const newReview = await Review.create({ user_id, book_id: book.book_id, rating, review_text });
    res.status(201).json({ status: 'OK', review: newReview });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/reviews/trending
 * Auth: required
 * Returns: 200 { status: 'OK', reviews: ScoredReview[] } — top 10 reviews from the last 7 days
 *   Score = likes × 2 + comments × 1.5. Includes User, Book, Likes, Comments.
 * Note: fetches up to 200 recent reviews then scores in memory.
 */
router.get('/trending', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const reviews = await Review.findAll({
      where: { created_at: { [Op.gte]: since } },
      include: [
        { model: User, attributes: ['username', 'user_id'] },
        { model: Book, attributes: ['title', 'cover_image', 'google_books_id'] },
        { model: Like, attributes: ['like_id'] },
        { model: Comment, attributes: ['comment_id'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 200,
    });
    const scored = reviews
      .map((r: any) => {
        const j = r.toJSON();
        return { ...j, score: (j.Likes?.length ?? 0) * 2 + (j.Comments?.length ?? 0) * 1.5 };
      })
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, 10);
    res.json({ status: 'OK', reviews: scored });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/reviews/discover
 * Auth: required
 * Query: { userId: number }
 * Returns: 200 { status: 'OK', reviews: ScoredReview[] } — top 20 reviews from the last 7 days,
 *   excluding reviews by users the caller follows and the caller themselves.
 *   Score = likes × 2 + comments × 1.5. Includes User, Book, Likes, Comments.
 */
router.get('/discover', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = Number(req.query['userId']);
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const follows = await Follow.findAll({
      where: { follower_id: userId },
      attributes: ['followed_id'],
    });
    const followedIds = (follows as unknown as Array<{ followed_id: number }>).map((f) => f.followed_id);
    const excludeIds = [...followedIds, userId].filter(Boolean);

    const whereClause: Record<string, unknown> = { created_at: { [Op.gte]: since } };
    if (excludeIds.length > 0) {
      whereClause['user_id'] = { [Op.notIn]: excludeIds };
    }

    const reviews = await Review.findAll({
      where: whereClause,
      include: [
        { model: User, attributes: ['username', 'user_id'] },
        { model: Book, attributes: ['title', 'cover_image', 'google_books_id'] },
        { model: Like, attributes: ['like_id'] },
        { model: Comment, attributes: ['comment_id'] },
      ],
      order: [['created_at', 'DESC']],
      limit: 200,
    });
    const scored = reviews
      .map((r: any) => {
        const j = r.toJSON();
        return { ...j, score: (j.Likes?.length ?? 0) * 2 + (j.Comments?.length ?? 0) * 1.5 };
      })
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, 20);
    res.json({ status: 'OK', reviews: scored });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/reviews/:critic_id
 * Auth: required
 * Params: { critic_id: number }
 * Returns: 200 { status: 'OK', review: Review } — includes User (username, user_id) and Book
 * Errors: 404 review not found
 */
router.get('/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const review = await Review.findByPk(req.params['critic_id'], {
      include: [
        { model: User, attributes: ['username', 'user_id'] },
        { model: Book, attributes: ['google_books_id', 'title', 'cover_image'] },
      ],
    });
    if (!review) {
      res.status(404).json({ status: 'Error', message: 'Review not found.' });
      return;
    }
    res.json({ status: 'OK', review });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * PUT /api/reviews/:critic_id
 * Auth: required (own review only)
 * Params: { critic_id: number }
 * Body: { rating?: number, review_text?: string }
 * Returns: 200 { status: 'OK', review: Review }
 * Errors: 403 forbidden | 404 review not found
 */
router.put('/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { rating, review_text } = req.body as { rating?: number; review_text?: string };
  try {
    const review = await Review.findByPk(req.params['critic_id']);
    if (!review) {
      res.status(404).json({ status: 'Error', message: 'Review not found.' });
      return;
    }

    if ((review as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    await review.update({
      rating: rating ?? review.rating,
      review_text: review_text ?? review.review_text,
    });
    res.json({ status: 'OK', review });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/reviews/:critic_id
 * Auth: required (own review only)
 * Params: { critic_id: number }
 * Returns: 200 { status: 'OK' }
 * Errors: 403 forbidden | 404 review not found
 */
router.delete('/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const review = await Review.findByPk(req.params['critic_id']);
    if (!review) {
      res.status(404).json({ status: 'Error', message: 'Review not found.' });
      return;
    }

    if ((review as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    await review.destroy();
    res.json({ status: 'OK' });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
