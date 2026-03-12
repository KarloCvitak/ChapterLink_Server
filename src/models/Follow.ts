import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface FollowAttributes {
  follow_id: number;
  follower_id: number;
  followed_id: number;
  created_at?: Date;
}

export type FollowCreationAttributes = Optional<FollowAttributes, 'follow_id' | 'created_at'>;

export class Follow
  extends Model<FollowAttributes, FollowCreationAttributes>
  implements FollowAttributes
{
  declare follow_id: number;
  declare follower_id: number;
  declare followed_id: number;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof Follow {
    return Follow.init(
      {
        follow_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        follower_id: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'korisnici', key: 'user_id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        followed_id: {
          type: DataTypes.INTEGER,
          allowNull: false,
          references: { model: 'korisnici', key: 'user_id' },
          onDelete: 'CASCADE',
          onUpdate: 'CASCADE',
        },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'pracenja', timestamps: false }
    );
  }
}
