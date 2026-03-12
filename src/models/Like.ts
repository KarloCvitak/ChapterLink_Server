import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface LikeAttributes {
  like_id: number;
  critic_id: number;
  user_id: number;
  created_at?: Date;
}

export type LikeCreationAttributes = Optional<LikeAttributes, 'like_id' | 'created_at'>;

export class Like
  extends Model<LikeAttributes, LikeCreationAttributes>
  implements LikeAttributes
{
  declare like_id: number;
  declare critic_id: number;
  declare user_id: number;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof Like {
    return Like.init(
      {
        like_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        critic_id: { type: DataTypes.INTEGER, allowNull: false },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'lajk_kritike', timestamps: false }
    );
  }
}
