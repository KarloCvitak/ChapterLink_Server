import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface BookAttributes {
  book_id: number;
  google_books_id: string;
  title: string;
  cover_image?: string | null;
  published_date?: string | null;
}

export type BookCreationAttributes = Optional<BookAttributes, 'book_id'>;

export class Book
  extends Model<BookAttributes, BookCreationAttributes>
  implements BookAttributes
{
  declare book_id: number;
  declare google_books_id: string;
  declare title: string;
  declare cover_image: string | null;
  declare published_date: string | null;

  static initModel(sequelize: Sequelize): typeof Book {
    return Book.init(
      {
        book_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        google_books_id: { type: DataTypes.STRING, allowNull: false, unique: true },
        title: { type: DataTypes.STRING, allowNull: false },
        cover_image: { type: DataTypes.STRING, allowNull: true },
        published_date: { type: DataTypes.STRING, allowNull: true },
      },
      { sequelize, tableName: 'knjige', timestamps: false }
    );
  }
}
