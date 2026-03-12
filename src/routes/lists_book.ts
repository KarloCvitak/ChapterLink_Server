import { Router, Request, Response, NextFunction } from 'express';
import { BookList, Book, Liste, Author } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

router.get('/', async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const bookLists = await BookList.findAll({
      include: [{ model: Book }, { model: Liste }],
    });
    res.json({ status: 'OK', bookLists });
  } catch (e: unknown) {
    next(e);
  }
});

router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { list_id, google_books_id, title, authors, cover_image, published_date, description } =
    req.body as {
      list_id: number;
      google_books_id: string;
      title: string;
      authors?: string;
      cover_image?: string;
      published_date?: string;
      description?: string;
    };

  if (!list_id || !google_books_id || !title) {
    res.status(400).json({ status: 'Error', message: 'list_id, google_books_id and title are required.' });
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

    const existing = await BookList.findOne({ where: { list_id, book_id: book.book_id } });
    if (existing) {
      res.status(409).json({ status: 'Error', message: 'Book already in list.' });
      return;
    }

    const bookList = await BookList.create({ list_id, book_id: book.book_id, description });
    res.status(201).json({ status: 'OK', bookList });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific paths before /:id
router.get('/list/:listId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const bookLists = await BookList.findAll({
      where: { list_id: Number(req.params['listId']) },
      include: [{ model: Book }],
    });
    res.json({ status: 'OK', bookLists });
  } catch (e: unknown) {
    next(e);
  }
});

router.get('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const bookList = await BookList.findByPk(req.params['id'], {
      include: [{ model: Book }, { model: Liste }],
    });
    if (!bookList) {
      res.status(404).json({ status: 'Error', message: 'BookList entry not found.' });
      return;
    }
    res.json({ status: 'OK', bookList });
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/:id', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const deleted = await BookList.destroy({ where: { list_book_id: Number(req.params['id']) } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'BookList entry not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

router.delete('/list/:listId/book/:googleBooksId', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { listId, googleBooksId } = req.params;
  try {
    const book = await Book.findOne({ where: { google_books_id: googleBooksId } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    const deleted = await BookList.destroy({ where: { list_id: Number(listId), book_id: book.book_id } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Book not in list.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
