import { Router, Request, Response, NextFunction } from 'express';
import { BookList, Book, Liste, Author } from '../models';
import { verifyToken } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/lists_book
 * Auth: required
 * Query: { limit?: number (max 100, default 50), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', bookLists: BookList[], total: number } — includes Book and Liste
 */
router.get('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 50), 100);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await BookList.findAndCountAll({
      include: [{ model: Book }, { model: Liste }],
      limit,
      offset,
    });
    res.json({ status: 'OK', bookLists: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/lists_book
 * Auth: required
 * Body: { list_id: number, book_id?: number, google_books_id?: string, title?: string,
 *         authors?: string, cover_image?: string, published_date?: string, description?: string }
 *   Either book_id (existing DB book) OR (google_books_id + title) must be provided.
 * Returns: 201 { status: 'OK', bookList: BookList }
 * Errors: 400 missing fields | 409 book already in list
 * Note: creates the Book (and Authors) in the DB if it doesn't exist yet.
 */
router.post('/', async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const { list_id, book_id, google_books_id, title, authors, cover_image, published_date, description } =
    req.body as {
      list_id: number;
      book_id?: number;
      google_books_id?: string;
      title?: string;
      authors?: string;
      cover_image?: string;
      published_date?: string;
      description?: string;
    };

  if (!list_id) {
    res.status(400).json({ status: 'Error', message: 'list_id is required.' });
    return;
  }

  try {
    let resolvedBookId: number;

    if (book_id) {
      // Book already exists in our DB — use its id directly
      resolvedBookId = book_id;
    } else {
      if (!google_books_id || !title) {
        res.status(400).json({ status: 'Error', message: 'Either book_id or (google_books_id + title) are required.' });
        return;
      }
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
      resolvedBookId = book.book_id;
    }

    const existing = await BookList.findOne({ where: { list_id, book_id: resolvedBookId } });
    if (existing) {
      res.status(409).json({ status: 'Error', message: 'Book already in list.' });
      return;
    }

    const bookList = await BookList.create({ list_id, book_id: resolvedBookId, description });
    res.status(201).json({ status: 'OK', bookList });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/lists_book/list/:listId
 * Auth: required
 * Params: { listId: number }
 * Returns: 200 { status: 'OK', bookLists: BookList[] } — includes Book
 */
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

/**
 * GET /api/lists_book/:id
 * Auth: required
 * Params: { id: number } — list_book_id
 * Returns: 200 { status: 'OK', bookList: BookList } — includes Book and Liste
 * Errors: 404 not found
 */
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

/**
 * DELETE /api/lists_book/:id
 * Auth: required
 * Params: { id: number } — list_book_id
 * Returns: 200 { status: 'OK' }
 * Errors: 404 not found
 */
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

/**
 * DELETE /api/lists_book/list/:listId/book/:googleBooksId
 * Auth: required
 * Params: { listId: number, googleBooksId: string }
 * Returns: 200 { status: 'OK' }
 * Errors: 404 book not found | 404 book not in list
 */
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
