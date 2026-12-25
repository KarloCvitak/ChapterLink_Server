# ChapterLink Server

REST API backend for ChapterLink — a social book-tracking application. Built with Node.js, Express 4, Sequelize 6, and MySQL. Fully written in TypeScript with strict mode enabled.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 20+ |
| Framework | Express 4 |
| ORM | Sequelize 6 (MySQL2 dialect) |
| Language | TypeScript 5 (strict) |
| Auth | JWT (fast-jwt) |
| Password hashing | bcrypt (rounds = 12) |
| Dev server | ts-node + nodemon |

---

## Project Structure

```
src/
├── config.ts                  # Typed config from environment variables
├── server.ts                  # App entry point — Express setup, route mounting
├── types/
│   └── express.d.ts           # Extends Express.Request with decoded JWT payload
├── middlewares/
│   └── verifyToken.ts         # JWT verification middleware (applied to all routes)
├── models/
│   ├── index.ts               # Sequelize init, associations, named exports
│   ├── User.ts
│   ├── Book.ts
│   ├── Author.ts
│   ├── Review.ts
│   ├── Like.ts
│   ├── Comment.ts
│   ├── Follow.ts
│   ├── Status.ts
│   ├── UserBook.ts
│   ├── Liste.ts
│   ├── BookList.ts
│   ├── Role.ts
│   ├── UserRole.ts
│   ├── Genre.ts
│   └── GenreBook.ts
└── routes/
    ├── authenticate.ts        # POST /register, POST /login
    ├── users.ts               # CRUD for users
    ├── books.ts               # CRUD for books
    ├── reviews.ts             # CRUD for reviews (kritike)
    ├── likes.ts               # Like/unlike reviews
    ├── comments.ts            # Comments on reviews
    ├── followings.ts          # Follow/unfollow users + feed
    ├── user_book.ts           # User's book shelf (status tracking)
    ├── lists.ts               # User-created book lists
    ├── lists_book.ts          # Books within lists
    ├── userRoles.ts           # Assign roles to users
    ├── status.ts              # Reading status lookup table
    └── search.ts              # Search books and users
```

---

## Getting Started

### Prerequisites

- Node.js 20+
- Docker with the Compose plugin
- npm

### Install dependencies

```bash
npm install
```

### Configure environment

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
openssl rand -base64 32
```

Set `SECRET` in `.env` to the generated value before starting the server.

| Variable | Description | Default |
|---|---|---|
| `PORT` | HTTP port | `3000` |
| `SECRET` | JWT signing secret | `supersecretkey` |
| `DB_HOST` | MySQL host | `localhost` |
| `DB_USER` | MySQL user | `root` |
| `DB_PASSWORD` | MySQL password | `root` |
| `DB_NAME` | Database name | `chapterlink` |
| `ALLOWED_ORIGIN` | CORS allowed origin | `http://localhost:4200` |

### Start the database

Start the MySQL 8 database in Docker:

```bash
docker compose up -d db
```

The container imports `sql_dump.sql` when its data volume is first created and
keeps database changes in the `mysql-data` volume. The database is published
only on `127.0.0.1:3306`, matching the default `DB_HOST=localhost` in `.env`.
The dump uses anonymized seed accounts with intentionally unusable password
hashes; register an account to test login.
Wait until it is healthy with `docker compose ps`, then run the backend with
`npm start`.

To stop the database without removing its data:

```bash
docker compose down
```

To also delete the local database data and re-import the SQL dump on the next
start, use `docker compose down -v`. This permanently removes the data in the
Docker volume.

### Run in development

```bash
npm start
```

Starts nodemon with ts-node. The server restarts automatically on any `.ts` file change.

### Build for production

```bash
npm run build   # compiles to dist/
npm run serve   # runs dist/server.js
```

---

## Authentication

All routes except `/api/authenticate/*` require a valid JWT in the `Authorization` header:

```
Authorization: Bearer <token>
```

Tokens are issued on login and contain `{ id, email, roles }`. They expire after the duration set in the JWT payload.

### Password hashing

New registrations use **bcrypt** (cost factor 12). Legacy SHA-256 accounts are detected on login by the absence of a `$2b$` prefix, verified against the old hash, then the stored hash is transparently upgraded to bcrypt so the account migrates on next successful login.

---

## API Reference

All endpoints are prefixed with `/api`.

### Authentication — `/api/authenticate`

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/register` | `username, email, password` | Register new user |
| POST | `/login` | `email, password` | Returns JWT token |

### Users — `/api/users`

| Method | Path | Description |
|---|---|---|
| GET | `/` | List all users (password excluded) |
| GET | `/:id` | Get user by ID (includes follower count) |
| PUT | `/:id` | Update username |
| DELETE | `/:id` | Delete user |

### Books — `/api/books`

| Method | Path | Description |
|---|---|---|
| GET | `/` | List all books |
| POST | `/` | Create book (with optional authors) |
| GET | `/google/:googleBooksId` | Find book by Google Books ID |
| GET | `/:id` | Get book by internal ID |
| PUT | `/:id` | Update book fields |
| DELETE | `/:id` | Delete book |

### Reviews — `/api/reviews`

| Method | Path | Description |
|---|---|---|
| GET | `/googleBooks/:googleBooksId` | Reviews for a book by Google Books ID |
| GET | `/book/:bookId` | Reviews for a book by internal ID |
| GET | `/user/:userId` | Reviews by a user |
| POST | `/` | Create review (auto-sets shelf status to Read) |
| GET | `/:critic_id` | Get review by ID |
| PUT | `/:critic_id` | Update rating/text |
| DELETE | `/:critic_id` | Delete review |

### Likes — `/api/likes`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All likes |
| POST | `/` | Like a review (`critic_id, user_id`) |
| GET | `/top-critics` | Top 5 most-liked reviews with user info |
| GET | `/critic/:critic_id` | Likes for a specific review |
| DELETE | `/critic/:critic_id` | Delete all likes for a review |
| DELETE | `/:critic_id/:user_id` | Remove a specific like |
| GET | `/:id` | Get like by ID |
| DELETE | `/:id` | Delete like by ID |

### Comments — `/api/comments`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All comments |
| POST | `/` | Add comment (`critic_id, user_id, comment_text`) |
| GET | `/critics/:critic_id` | Comments for a review |
| GET | `/:id` | Get comment by ID |
| PUT | `/:id` | Update comment text |
| DELETE | `/:id` | Delete comment |

### Followings — `/api/followings`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All follow relationships |
| POST | `/` | Follow a user (`follower_id, followed_id`) |
| DELETE | `/` | Unfollow (`follower_id, followed_id` in body) |
| GET | `/check/:followerId/:followedId` | Check if following |
| GET | `/:user_id` | Feed — reviews from users followed by `user_id` |

### User Book Shelf — `/api/user-book`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All shelf entries |
| POST | `/` | Add book to shelf (creates book if needed) |
| GET | `/status?user_id=&google_books_id=` | Get shelf status for a book |
| GET | `/user/:userId/status/:statusId` | Get books by status for a user |
| DELETE | `/:userId/:googleBooksId/status` | Remove book from shelf |
| GET | `/:id` | Get shelf entry by ID |
| PUT | `/:id` | Update shelf entry |
| DELETE | `/:id` | Delete shelf entry |

### Lists — `/api/lists`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All lists |
| POST | `/` | Create list (`user_id, title, description?`) |
| GET | `/user/:userId` | Lists for a user (with books) |
| GET | `/:id` | Get list with books |
| PUT | `/:id` | Update title/description |
| DELETE | `/:id` | Delete list |

### List Books — `/api/lists-book`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All list-book entries |
| POST | `/` | Add book to list (creates book if needed) |
| GET | `/list/:listId` | Books in a list |
| GET | `/:id` | Get entry by ID |
| DELETE | `/:id` | Remove entry by ID |
| DELETE | `/list/:listId/book/:googleBooksId` | Remove book from list by Google Books ID |

### User Roles — `/api/user-roles`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All user-role assignments |
| POST | `/` | Assign role to user (idempotent) |
| GET | `/user/:userId` | Roles for a user |
| GET | `/:id` | Get assignment by ID |
| DELETE | `/:id` | Remove role assignment |

### Statuses — `/api/status`

| Method | Path | Description |
|---|---|---|
| GET | `/` | All reading statuses |
| POST | `/` | Create status |
| GET | `/:id` | Get status by ID |
| PUT | `/:id` | Update status name |
| DELETE | `/:id` | Delete status |

Default statuses seeded in DB: `1 = Want to Read`, `2 = Read`, `3 = Currently Reading`.

### Search — `/api/search`

| Method | Path | Query | Description |
|---|---|---|---|
| GET | `/` | `?q=` | Search both books and users |
| GET | `/books` | `?q=` | Search books by title |
| GET | `/users` | `?q=` | Search users by username |

---

## Database Schema (summary)

| Table | Model | Description |
|---|---|---|
| `korisnici` | User | App users |
| `knjige` | Book | Books (keyed by Google Books ID) |
| `autori_knjiga` | Author | Authors (M:M with books) |
| `kritike` | Review | User reviews with rating |
| `lajk_kritike` | Like | Likes on reviews |
| `komentari_na_kritike` | Comment | Comments on reviews |
| `pracenja` | Follow | Follow relationships |
| `statusi` | Status | Reading statuses |
| `knjiga_korisnika` | UserBook | User's book shelf |
| `liste` | Liste | User-created lists |
| `knjiga_liste` | BookList | Books in a list |
| `role` | Role | User roles (Admin, User, etc.) |
| `korisnicke_role` | UserRole | User↔Role assignments |
| `zanr_knjiga` | Genre | Book genres |
| `zanr_knjiga_has_knjige` | GenreBook | Genre↔Book join table |

---

## Bugs Fixed During Migration

| ID | Location | Description |
|---|---|---|
| B01 | `likes.ts` | `/top-critics` was shadowed by `/:id` — specific route now registered first |
| B02 | `reviews.ts` | `/user/:userId`, `/book/:id`, `/googleBooks/:id` shadowed by `/:critic_id` — reordered |
| B03 | `followings.ts` | `/check/:followerId/:followedId` shadowed by `/:user_id` — reordered |
| B04 | `user_book.ts` | `/status`, `/user/:userId/status/:statusId` shadowed by `/:id` — reordered |
| B05 | `authenticate.ts` | Passwords stored as SHA-256. Migrated to bcrypt with backward-compatible login upgrade |
| B06 | `authenticate.ts` | Username/email availability checked sequentially — replaced with `Promise.all` |
| B07 | All routes | `req.params` strings passed directly to Sequelize `where` for number ID fields — wrapped with `Number()` |
| B08 | `reviews.ts` | POST review created placeholder book records if book not found — now returns 400 |
| B09 | Various | `console.log`/`console.error` left in production code — removed |
| B10 | All routes | Route factory pattern `module.exports = (express, pool) => {}` with unused pool — replaced with plain Router |
