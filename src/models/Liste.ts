import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface ListeAttributes {
  list_id: number;
  user_id: number;
  title: string;
  description?: string | null;
  created_at?: Date;
}

export type ListeCreationAttributes = Optional<ListeAttributes, 'list_id' | 'created_at'>;

export class Liste
  extends Model<ListeAttributes, ListeCreationAttributes>
  implements ListeAttributes
{
  declare list_id: number;
  declare user_id: number;
  declare title: string;
  declare description: string | null;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof Liste {
    return Liste.init(
      {
        list_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        title: { type: DataTypes.STRING, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'liste', timestamps: false }
    );
  }
}
