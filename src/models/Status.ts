import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface StatusAttributes {
  status_id: number;
  status_name: string;
}

export type StatusCreationAttributes = Optional<StatusAttributes, 'status_id'>;

export class Status
  extends Model<StatusAttributes, StatusCreationAttributes>
  implements StatusAttributes
{
  declare status_id: number;
  declare status_name: string;

  static initModel(sequelize: Sequelize): typeof Status {
    return Status.init(
      {
        status_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        status_name: { type: DataTypes.STRING(50), allowNull: false },
      },
      { sequelize, tableName: 'statusi', timestamps: false }
    );
  }
}
