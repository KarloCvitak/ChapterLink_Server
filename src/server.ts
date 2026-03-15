import express, { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import config from './config';
import { DataTypes } from 'sequelize';
import { sequelize, Status, CommentVote } from './models';
import { STATUS } from './constants';

import authenticateRouter from './routes/authenticate';
import usersRouter from './routes/users';
import booksRouter from './routes/books';
import reviewsRouter from './routes/reviews';
import likesRouter from './routes/likes';
import commentsRouter from './routes/comments';
import followingsRouter from './routes/followings';
import userBookRouter from './routes/user_book';
import listsRouter from './routes/lists';
import listsBookRouter from './routes/lists_book';
import userRolesRouter from './routes/userRoles';
import statusRouter from './routes/status';
import searchRouter from './routes/search';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(helmet());

app.use((req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('Access-Control-Allow-Origin', config.allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(morgan('dev'));
app.use(express.json());

app.use('/api/authenticate', authenticateRouter);
app.use('/api/users', usersRouter);
app.use('/api/books', booksRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/likes', likesRouter);
app.use('/api/comments', commentsRouter);
app.use('/api/followings', followingsRouter);
app.use('/api/user_book', userBookRouter);
app.use('/api/lists', listsRouter);
app.use('/api/lists_book', listsBookRouter);
app.use('/api/user_roles', userRolesRouter);
app.use('/api/status', statusRouter);
app.use('/api/search', searchRouter);

// Must be last — catches any error passed via next(err) from route handlers.
app.use(errorHandler);

const REQUIRED_STATUSES = [
  { status_id: STATUS.READING,      status_name: 'Reading' },
  { status_id: STATUS.READ,         status_name: 'Read' },
  { status_id: STATUS.WANT_TO_READ, status_name: 'Want to Read' },
  { status_id: STATUS.FAVORITED,    status_name: 'Favorited' },
];

async function runMigrations() {
  const qi = sequelize.getQueryInterface();

  // Add parent_comment_id to comments table if missing
  const commentCols = await qi.describeTable('komentari_na_kritike');
  if (!commentCols['parent_comment_id']) {
    await qi.addColumn('komentari_na_kritike', 'parent_comment_id', {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
    });
  }

  // Add reading_goal to users table if missing
  const userCols = await qi.describeTable('korisnici');
  if (!userCols['reading_goal']) {
    await qi.addColumn('korisnici', 'reading_goal', {
      type: DataTypes.SMALLINT.UNSIGNED,
      allowNull: true,
      defaultValue: null,
    });
  }

  // Create comment_votes table if missing (no-op if already exists)
  await CommentVote.sync({ force: false });

  // Seed required statuses
  for (const s of REQUIRED_STATUSES) {
    await Status.findOrCreate({ where: { status_id: s.status_id }, defaults: s });
  }
}

async function bootstrap() {
  await sequelize.authenticate();
  await runMigrations();

  app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
  });
}

bootstrap().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error('Failed to start server:', message);
  process.exit(1);
});
