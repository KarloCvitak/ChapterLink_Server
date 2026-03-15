import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface UserAttributes {
  user_id: number;
  username: string;
  email: string;
  password_hash: string;
  reading_goal?: number | null;
  created_at?: Date;
}

export type UserCreationAttributes = Optional<UserAttributes, 'user_id' | 'reading_goal' | 'created_at'>;

export class User
  extends Model<UserAttributes, UserCreationAttributes>
  implements UserAttributes
{
  declare user_id: number;
  declare username: string;
  declare email: string;
  declare password_hash: string;
  declare reading_goal: number | null;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof User {
    return User.init(
      {
        user_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        username: { type: DataTypes.STRING(50), allowNull: false },
        email: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        password_hash: { type: DataTypes.STRING(255), allowNull: false },
        reading_goal: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: true, defaultValue: null },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'korisnici', timestamps: false }
    );
  }
}
