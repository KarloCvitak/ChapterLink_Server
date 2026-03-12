import { Router, Request, Response, NextFunction } from 'express';
import { Book, Author } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const books = await Book.findAll();
    res.json({ status: 'OK', books });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { google_books_id, title, authors, cover_image, published_date } = req.body as {
    google_books_id: string;
    title: string;
    authors: string;
    cover_image?: string;
    published_date?: string;
  };

  if (!google_books_id || !title) {
    res.status(400).json({ status: 'Error', message: 'google_books_id and title are required.' });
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

    res.json({ status: 'OK', book });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific routes before parameterised /:id
router.get('/google/:googleBooksId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const book = await Book.findOne({ where: { google_books_id: req.params['googleBooksId'] } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    res.json({ status: 'OK', book });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const book = await Book.findByPk(req.params['id']);
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    res.json({ status: 'OK', book });
  } catch (e: unknown) {
    next(e);
  }
});

router.put('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await Book.update(req.body as Partial<Book>, { where: { book_id: Number(req.params['id']) } });
    const book = await Book.findByPk(req.params['id']);
    res.json({ status: 'OK', book });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    await Book.destroy({ where: { book_id: Number(req.params['id']) } });
    res.json({ status: 'OK' });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
