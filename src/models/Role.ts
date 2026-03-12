import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface RoleAttributes {
  role_id: number;
  role_name: string;
}

export type RoleCreationAttributes = Optional<RoleAttributes, 'role_id'>;

export class Role
  extends Model<RoleAttributes, RoleCreationAttributes>
  implements RoleAttributes
{
  declare role_id: number;
  declare role_name: string;

  static initModel(sequelize: Sequelize): typeof Role {
    return Role.init(
      {
        role_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        role_name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
      },
      { sequelize, tableName: 'role', timestamps: false }
    );
  }
}
