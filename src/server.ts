import express, { Request, Response, NextFunction } from 'express';
import morgan from 'morgan';
import config from './config';
import { sequelize } from './models';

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

sequelize
  .authenticate()
  .then(() => {
    app.listen(config.port, () => {
      console.log(`Server running on port ${config.port}`);
    });
  })
  .catch((err: unknown) => {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Unable to connect to database:', message);
    process.exit(1);
  });
