import { Model, DataTypes } from 'sequelize';
import type { Sequelize } from 'sequelize';

export class GenreBook extends Model {
  static initModel(sequelize: Sequelize): typeof GenreBook {
    return GenreBook.init(
      {
        genre_id: { type: DataTypes.INTEGER, allowNull: false },
        book_id: { type: DataTypes.INTEGER, allowNull: false },
      },
      { sequelize, tableName: 'zanr_knjiga_has_knjige', timestamps: false }
    );
  }
}
