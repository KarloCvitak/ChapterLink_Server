import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface UserRoleAttributes {
  user_role_id: number;
  user_id: number;
  role_id: number;
}

export type UserRoleCreationAttributes = Optional<UserRoleAttributes, 'user_role_id'>;

export class UserRole
  extends Model<UserRoleAttributes, UserRoleCreationAttributes>
  implements UserRoleAttributes
{
  declare user_role_id: number;
  declare user_id: number;
  declare role_id: number;

  static initModel(sequelize: Sequelize): typeof UserRole {
    return UserRole.init(
      {
        user_role_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        role_id: { type: DataTypes.INTEGER, allowNull: false },
      },
      { sequelize, tableName: 'korisnicke_role', timestamps: false }
    );
  }
}
