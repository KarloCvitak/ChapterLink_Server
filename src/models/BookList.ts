import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface BookListAttributes {
  list_book_id: number;
  list_id: number;
  book_id: number;
  description?: string | null;
  created_at?: Date;
}

export type BookListCreationAttributes = Optional<BookListAttributes, 'list_book_id' | 'created_at'>;

export class BookList
  extends Model<BookListAttributes, BookListCreationAttributes>
  implements BookListAttributes
{
  declare list_book_id: number;
  declare list_id: number;
  declare book_id: number;
  declare description: string | null;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof BookList {
    return BookList.init(
      {
        list_book_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        list_id: { type: DataTypes.INTEGER, allowNull: false },
        book_id: { type: DataTypes.INTEGER, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'knjiga_liste', timestamps: false }
    );
  }
}
