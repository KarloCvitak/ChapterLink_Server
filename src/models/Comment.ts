import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface CommentAttributes {
  comment_id: number;
  critic_id: number;
  user_id: number;
  comment_text: string;
  parent_comment_id?: number | null;
  created_at?: Date;
}

export type CommentCreationAttributes = Optional<CommentAttributes, 'comment_id' | 'parent_comment_id' | 'created_at'>;

export class Comment
  extends Model<CommentAttributes, CommentCreationAttributes>
  implements CommentAttributes
{
  declare comment_id: number;
  declare critic_id: number;
  declare user_id: number;
  declare comment_text: string;
  declare parent_comment_id: number | null;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof Comment {
    return Comment.init(
      {
        comment_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        critic_id: { type: DataTypes.INTEGER, allowNull: false },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        comment_text: { type: DataTypes.TEXT, allowNull: false },
        parent_comment_id: { type: DataTypes.INTEGER, allowNull: true, defaultValue: null },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      { sequelize, tableName: 'komentari_na_kritike', timestamps: false }
    );
  }
}
