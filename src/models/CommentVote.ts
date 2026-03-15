import { Model, DataTypes, Optional } from 'sequelize';
import type { Sequelize } from 'sequelize';

export interface CommentVoteAttributes {
  vote_id: number;
  comment_id: number;
  user_id: number;
  created_at?: Date;
}

export type CommentVoteCreationAttributes = Optional<CommentVoteAttributes, 'vote_id' | 'created_at'>;

export class CommentVote
  extends Model<CommentVoteAttributes, CommentVoteCreationAttributes>
  implements CommentVoteAttributes
{
  declare vote_id: number;
  declare comment_id: number;
  declare user_id: number;
  declare created_at: Date;

  static initModel(sequelize: Sequelize): typeof CommentVote {
    return CommentVote.init(
      {
        vote_id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
        comment_id: { type: DataTypes.INTEGER, allowNull: false },
        user_id: { type: DataTypes.INTEGER, allowNull: false },
        created_at: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
      },
      {
        sequelize,
        tableName: 'comment_votes',
        timestamps: false,
        indexes: [{ unique: true, fields: ['comment_id', 'user_id'] }],
      }
    );
  }
}
