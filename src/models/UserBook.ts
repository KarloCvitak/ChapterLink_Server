import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface UserBookAttributes {
  user_book_id: number;
  user_id: number;
  book_id: number;
  status_id: number;
  created_at?: Date;
}

export type UserBookCreationAttributes = Optional<UserBookAttributes, 'user_book_id' | 'created_at'>;

export class UserBook
  extends Model<UserBookAttributes, UserBookCreationAttributes>
  implements UserBookAttributes
{
  declare user_book_id: number;
  declare user_id: number;
  declare book_id: number;
  declare status_id: number;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof UserBook {
    return UserBook.init(
      {
        user_book_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        book_id: { type: DataTypes.INTEGER, allowNull: false },
        status_id: { type: DataTypes.INTEGER, allowNull: false },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'knjiga_korisnika', timestamps: false }
    );
  }
}
