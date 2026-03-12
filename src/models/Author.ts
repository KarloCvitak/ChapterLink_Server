import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface AuthorAttributes {
  author_id: number;
  name: string;
}

export type AuthorCreationAttributes = Optional<AuthorAttributes, 'author_id'>;

export class Author
  extends Model<AuthorAttributes, AuthorCreationAttributes>
  implements AuthorAttributes
{
  declare author_id: number;
  declare name: string;

  static initModel(sequelize: Sequelize): typeof Author {
    return Author.init(
      {
        author_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING, allowNull: false, unique: true },
      },
      { sequelize, tableName: 'autori_knjiga', timestamps: false }
    );
  }
}
