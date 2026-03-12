import { Router, Request, Response, NextFunction } from 'express';
import { UserBook, Book, Status, Author } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userBooks = await UserBook.findAll({ include: [{ model: Book }, { model: Status }] });
    res.json({ status: 'OK', userBooks });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, google_books_id, title, authors, cover_image, published_date, status_id } =
    req.body as {
      user_id: number;
      google_books_id: string;
      title: string;
      authors: string;
      cover_image?: string;
      published_date?: string;
      status_id: number;
    };

  if (!google_books_id || !title || !status_id) {
    res.status(400).json({ status: 'Error', message: 'google_books_id, title and status_id are required.' });
    return;
  }

  try {
    let book = await Book.findOne({ where: { google_books_id } });
    if (!book) {
      book = await Book.create({ google_books_id, title, cover_image, published_date });

      if (authors) {
        const authorNames = authors.split(',').map((n) => n.trim()).filter(Boolean);
        const authorInstances = await Promise.all(
          authorNames.map((name) => Author.findOrCreate({ where: { name }, defaults: { name } }))
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await (book as any).setAuthors(authorInstances.map(([a]) => a));
      }
    }

    let userBook = await UserBook.findOne({ where: { user_id, book_id: book.book_id } });

    if (userBook) {
      await userBook.update({ status_id });
    } else {
      userBook = await UserBook.create({ user_id, book_id: book.book_id, status_id });
    }

    res.json({ status: 'OK', userBook });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific paths before /:id
router.get('/status', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, google_books_id } = req.query as { user_id: string; google_books_id: string };
  try {
    const userBook = await UserBook.findOne({
      where: { user_id: Number(user_id) },
      include: [{ model: Book, where: { google_books_id } }],
    });
    res.json({ status: 'OK', status_id: userBook?.status_id ?? null });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/user/:userId/status/:statusId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { userId, statusId } = req.params;
  try {
    const userBooks = await UserBook.findAll({
      where: { user_id: Number(userId), status_id: Number(statusId) },
      include: [{ model: Book }],
    });
    res.json({ status: 'OK', books: userBooks });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:userId/:googleBooksId/status', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { userId, googleBooksId } = req.params;
  try {
    const book = await Book.findOne({ where: { google_books_id: googleBooksId } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    const deleted = await UserBook.destroy({ where: { user_id: userId, book_id: book.book_id } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userBook = await UserBook.findByPk(req.params['id'], {
      include: [{ model: Book }, { model: Status }],
    });
    if (!userBook) {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
      return;
    }
    res.json({ status: 'OK', userBook });
  } catch (e: unknown) {
    next(e);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const [updated] = await UserBook.update(req.body as Partial<UserBook>, {
      where: { user_book_id: Number(req.params['id']) },
    });
    if (!updated) {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
      return;
    }
    const userBook = await UserBook.findByPk(req.params['id']);
    res.json({ status: 'OK', userBook });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await UserBook.destroy({ where: { user_book_id: Number(req.params['id']) } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
