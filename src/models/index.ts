import { Sequelize } from 'sequelize';
import config from '../config';

import { User } from './User';
import { Book } from './Book';
import { Author } from './Author';
import { Review } from './Review';
import { Like } from './Like';
import { Comment } from './Comment';
import { CommentVote } from './CommentVote';
import { Follow } from './Follow';
import { Status } from './Status';
import { UserBook } from './UserBook';
import { Liste } from './Liste';
import { BookList } from './BookList';
import { Role } from './Role';
import { UserRole } from './UserRole';
import { Genre } from './Genre';
import { GenreBook } from './GenreBook';

const sequelize = new Sequelize(
  config.pool.database,
  config.pool.user,
  config.pool.password,
  {
    host: config.pool.host,
    dialect: 'mysql',
    logging: false,
    pool: {
      max: 10,
      min: 2,
      acquire: 30000,
      idle: 10000,
    },
  }
);

/* ---------- initialise models ---------- */
User.initModel(sequelize);
Book.initModel(sequelize);
Author.initModel(sequelize);
Review.initModel(sequelize);
Like.initModel(sequelize);
Comment.initModel(sequelize);
CommentVote.initModel(sequelize);
Follow.initModel(sequelize);
Status.initModel(sequelize);
UserBook.initModel(sequelize);
Liste.initModel(sequelize);
BookList.initModel(sequelize);
Role.initModel(sequelize);
UserRole.initModel(sequelize);
Genre.initModel(sequelize);
GenreBook.initModel(sequelize);

/* ---------- associations ---------- */

// Author <-> Book (many-to-many)
Author.belongsToMany(Book, {
  through: 'knjige_has_autori_knjiga',
  foreignKey: 'author_id',
  timestamps: false,
});
Book.belongsToMany(Author, {
  through: 'knjige_has_autori_knjiga',
  foreignKey: 'book_id',
  timestamps: false,
});

// User <-> Review
User.hasMany(Review, { foreignKey: 'user_id' });
Review.belongsTo(User, { foreignKey: 'user_id' });

// Book <-> Review
Book.hasMany(Review, { foreignKey: 'book_id' });
Review.belongsTo(Book, { foreignKey: 'book_id' });

// Review <-> Comment
Review.hasMany(Comment, { foreignKey: 'critic_id' });
Comment.belongsTo(Review, { foreignKey: 'critic_id' });

// User <-> Comment
User.hasMany(Comment, { foreignKey: 'user_id' });
Comment.belongsTo(User, { foreignKey: 'user_id' });

// Comment <-> CommentVote
Comment.hasMany(CommentVote, { foreignKey: 'comment_id' });
CommentVote.belongsTo(Comment, { foreignKey: 'comment_id' });

// User <-> CommentVote
User.hasMany(CommentVote, { foreignKey: 'user_id' });
CommentVote.belongsTo(User, { foreignKey: 'user_id' });

// User <-> Role (many-to-many via UserRole)
User.belongsToMany(Role, { through: UserRole, foreignKey: 'user_id', otherKey: 'role_id' });
Role.belongsToMany(User, { through: UserRole, foreignKey: 'role_id', otherKey: 'user_id' });

// UserRole direct associations (needed for include in UserRole.findAll)
UserRole.belongsTo(User, { foreignKey: 'user_id' });
UserRole.belongsTo(Role, { foreignKey: 'role_id' });
User.hasMany(UserRole, { foreignKey: 'user_id' });
Role.hasMany(UserRole, { foreignKey: 'role_id' });

// User <-> UserBook
User.hasMany(UserBook, { foreignKey: 'user_id' });
UserBook.belongsTo(User, { foreignKey: 'user_id' });

// Book <-> UserBook
Book.hasMany(UserBook, { foreignKey: 'book_id' });
UserBook.belongsTo(Book, { foreignKey: 'book_id' });

// Status <-> UserBook
Status.hasMany(UserBook, { foreignKey: 'status_id' });
UserBook.belongsTo(Status, { foreignKey: 'status_id' });

// User <-> Liste
User.hasMany(Liste, { foreignKey: 'user_id' });
Liste.belongsTo(User, { foreignKey: 'user_id' });

// Liste <-> BookList
Liste.hasMany(BookList, { foreignKey: 'list_id' });
BookList.belongsTo(Liste, { foreignKey: 'list_id' });

// Book <-> BookList
Book.hasMany(BookList, { foreignKey: 'book_id' });
BookList.belongsTo(Book, { foreignKey: 'book_id' });

// Genre <-> Book (many-to-many via GenreBook)
Genre.belongsToMany(Book, { through: GenreBook, foreignKey: 'genre_id' });
Book.belongsToMany(Genre, { through: GenreBook, foreignKey: 'book_id' });

// User <-> Follow (self-referential)
User.hasMany(Follow, { foreignKey: 'follower_id', as: 'Following' });
User.hasMany(Follow, { foreignKey: 'followed_id', as: 'Followers' });
Follow.belongsTo(User, { foreignKey: 'follower_id', as: 'Follower' });
Follow.belongsTo(User, { foreignKey: 'followed_id', as: 'Followed' });

// User / Review <-> Like
User.hasMany(Like, { foreignKey: 'user_id' });
Review.hasMany(Like, { foreignKey: 'critic_id' });
Like.belongsTo(User, { foreignKey: 'user_id' });
Like.belongsTo(Review, { foreignKey: 'critic_id' });

export {
  sequelize,
  User,
  Book,
  Author,
  Review,
  Like,
  Comment,
  CommentVote,
  Follow,
  Status,
  UserBook,
  Liste,
  BookList,
  Role,
  UserRole,
  Genre,
  GenreBook,
};
