import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface GenreAttributes {
  genre_id: number;
  name: string;
}

export type GenreCreationAttributes = Optional<GenreAttributes, 'genre_id'>;

export class Genre
  extends Model<GenreAttributes, GenreCreationAttributes>
  implements GenreAttributes
{
  declare genre_id: number;
  declare name: string;

  static initModel(sequelize: Sequelize): typeof Genre {
    return Genre.init(
      {
        genre_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING, allowNull: false },
      },
      { sequelize, tableName: 'zanr_knjiga', timestamps: false }
    );
  }
}
