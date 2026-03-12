import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface ReviewAttributes {
  critic_id: number;
  user_id: number;
  book_id: number;
  rating: number;
  review_text?: string | null;
  created_at?: Date;
}

export type ReviewCreationAttributes = Optional<ReviewAttributes, 'critic_id' | 'created_at'>;

export class Review
  extends Model<ReviewAttributes, ReviewCreationAttributes>
  implements ReviewAttributes
{
  declare critic_id: number;
  declare user_id: number;
  declare book_id: number;
  declare rating: number;
  declare review_text: string | null;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof Review {
    return Review.init(
      {
        critic_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        book_id: { type: DataTypes.INTEGER, allowNull: false },
        rating: { type: DataTypes.INTEGER, allowNull: false },
        review_text: { type: DataTypes.TEXT, allowNull: true },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'kritike', timestamps: false }
    );
  }
}
