import { Router, Request, Response, NextFunction } from 'express';
import { Review, Book, User, UserBook } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

// All specific sub-paths registered BEFORE /:critic_id to avoid shadowing

router.get('/googleBooks/:googleBooksId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

router.get('/book/:bookId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

// BUG-B02 fixed: registered BEFORE /:critic_id
router.get('/user/:userId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const reviews = await Review.findAll({
      where: { user_id: Number(req.params['userId']) },
      include: [{ model: Book }],
      order: [['created_at', 'DESC']],
    });
    res.json({ status: 'OK', reviews });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

    // Upsert UserBook status to 'Read' (status_id 2 = Read)
    const [userBook] = await UserBook.findOrCreate({
      where: { user_id, book_id: book.book_id },
      defaults: { user_id, book_id: book.book_id, status_id: 2 },
    });
    if (userBook.status_id !== 2) {
      await userBook.update({ status_id: 2 });
    }

    const newReview = await Review.create({ user_id, book_id: book.book_id, rating, review_text });
    res.status(201).json({ status: 'OK', review: newReview });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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

router.put('/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { rating, review_text } = req.body as { rating?: number; review_text?: string };
  try {
    const review = await Review.findByPk(req.params['critic_id']);
    if (!review) {
      res.status(404).json({ status: 'Error', message: 'Review not found.' });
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

router.delete('/:critic_id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await Review.destroy({ where: { critic_id: req.params['critic_id'] } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Review not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
