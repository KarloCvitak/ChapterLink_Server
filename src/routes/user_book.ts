import { Router, Response, NextFunction } from 'express';
import { Op } from 'sequelize';
import { UserBook, Book, Status, Author } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';
import { STATUS } from '../constants';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/user_book
 * Auth: required
 * Returns: 200 { status: 'OK', userBooks: UserBook[] } — includes Book and Status
 */
router.get('/', async (_req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userBooks = await UserBook.findAll({ include: [{ model: Book }, { model: Status }] });
    res.json({ status: 'OK', userBooks });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/user_book
 * Auth: required (caller must be the owner — user_id must match token)
 * Body: { user_id: number, google_books_id: string, title: string, authors?: string,
 *         cover_image?: string, published_date?: string, status_id: number }
 * Returns: 200 { status: 'OK', userBook: UserBook }
 * Errors: 400 missing fields | 403 user_id mismatch
 * Note: creates the Book (and Authors) in the DB if it doesn't exist yet.
 *   Favorites (status_id 4) are stored as a separate row from the reading status (1–3),
 *   so a book can have both a reading status and a favorite record simultaneously.
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

  if (req.decoded!.id !== user_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot add books for another user.' });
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

    // Favorite (status 4) is stored as a separate record from reading status (1–3)
    const whereClause =
      status_id === STATUS.FAVORITED
        ? { user_id, book_id: book.book_id, status_id: STATUS.FAVORITED }
        : { user_id, book_id: book.book_id, status_id: { [Op.in]: [STATUS.READING, STATUS.READ, STATUS.WANT_TO_READ] } };

    let userBook = await UserBook.findOne({ where: whereClause });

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

/**
 * GET /api/user_book/status
 * Auth: required
 * Query: { user_id: number, google_books_id: string }
 * Returns: 200 { status: 'OK', status_id: number | null } — reading status (1–3) only, null if not in library
 */
router.get('/status', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, google_books_id } = req.query as { user_id: string; google_books_id: string };
  try {
    const userBook = await UserBook.findOne({
      where: { user_id: Number(user_id), status_id: { [Op.in]: [STATUS.READING, STATUS.READ, STATUS.WANT_TO_READ] } },
      include: [{ model: Book, where: { google_books_id } }],
    });
    res.json({ status: 'OK', status_id: userBook?.status_id ?? null });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/user_book/favorite
 * Auth: required
 * Query: { user_id: number, google_books_id: string }
 * Returns: 200 { status: 'OK', isFavorited: boolean }
 */
router.get('/favorite', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { user_id, google_books_id } = req.query as { user_id: string; google_books_id: string };
  try {
    const userBook = await UserBook.findOne({
      where: { user_id: Number(user_id), status_id: STATUS.FAVORITED },
      include: [{ model: Book, where: { google_books_id } }],
    });
    res.json({ status: 'OK', isFavorited: !!userBook });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/user_book/user/:userId/status/:statusId
 * Auth: required
 * Params: { userId: number, statusId: number }
 * Query: { limit?: number (max 100, default 12), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', books: UserBook[], total: number } — includes Book
 */
router.get('/user/:userId/status/:statusId', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { userId, statusId } = req.params;
  const limit = Math.min(Number(req.query['limit'] ?? 12), 100);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await UserBook.findAndCountAll({
      where: { user_id: Number(userId), status_id: Number(statusId) },
      include: [{ model: Book }],
      limit,
      offset,
    });
    res.json({ status: 'OK', books: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/user_book/:userId/:googleBooksId/status
 * Auth: required (own library only)
 * Params: { userId: number, googleBooksId: string }
 * Returns: 200 { status: 'OK' }
 * Errors: 403 forbidden | 404 book or UserBook not found
 * Note: removes the reading status record (1–3) only; does NOT touch the favorite record.
 */
router.delete('/:userId/:googleBooksId/status', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { userId, googleBooksId } = req.params;

  if (req.decoded!.id !== Number(userId)) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  try {
    const book = await Book.findOne({ where: { google_books_id: googleBooksId } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    const deleted = await UserBook.destroy({
      where: { user_id: userId, book_id: book.book_id, status_id: { [Op.in]: [STATUS.READING, STATUS.READ, STATUS.WANT_TO_READ] } },
    });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/user_book/:userId/:googleBooksId/favorite
 * Auth: required (own library only)
 * Params: { userId: number, googleBooksId: string }
 * Returns: 200 { status: 'OK' }
 * Errors: 403 forbidden | 404 book or favorite record not found
 * Note: removes only the favorite record (status_id 4); reading status is unaffected.
 */
router.delete('/:userId/:googleBooksId/favorite', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { userId, googleBooksId } = req.params;

  if (req.decoded!.id !== Number(userId)) {
    res.status(403).json({ status: 'Error', message: 'Forbidden.' });
    return;
  }

  try {
    const book = await Book.findOne({ where: { google_books_id: googleBooksId } });
    if (!book) {
      res.status(404).json({ status: 'Error', message: 'Book not found.' });
      return;
    }
    const deleted = await UserBook.destroy({
      where: { user_id: userId, book_id: book.book_id, status_id: STATUS.FAVORITED },
    });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Favorite not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/user_book/:id
 * Auth: required
 * Params: { id: number } — user_book_id
 * Returns: 200 { status: 'OK', userBook: UserBook } — includes Book and Status
 * Errors: 404 not found
 */
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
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

/**
 * PUT /api/user_book/:id
 * Auth: required (own entry only)
 * Params: { id: number } — user_book_id
 * Body: { status_id: number }
 * Returns: 200 { status: 'OK', userBook: UserBook }
 * Errors: 400 missing status_id | 403 forbidden | 404 not found
 */
router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userBook = await UserBook.findByPk(Number(req.params['id']));
    if (!userBook) {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
      return;
    }

    if ((userBook as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    // Only allow updating status_id to prevent overwriting user_id / book_id
    const { status_id } = req.body as { status_id?: number };
    if (status_id == null) {
      res.status(400).json({ status: 'Error', message: 'status_id is required.' });
      return;
    }

    await userBook.update({ status_id });
    res.json({ status: 'OK', userBook: await UserBook.findByPk(req.params['id']) });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/user_book/:id
 * Auth: required (own entry only)
 * Params: { id: number } — user_book_id
 * Returns: 200 { status: 'OK' }
 * Errors: 403 forbidden | 404 not found
 */
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userBook = await UserBook.findByPk(Number(req.params['id']));
    if (!userBook) {
      res.status(404).json({ status: 'Error', message: 'UserBook not found.' });
      return;
    }

    if ((userBook as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    await userBook.destroy();
    res.json({ status: 'OK' });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
