import { Router, Response, NextFunction } from 'express';
import { fn, col, literal } from 'sequelize';
import { Comment, CommentVote, User } from '../models';
import { verifyToken, AuthRequest } from '../middlewares/verifyToken';

const router = Router();
router.use(verifyToken);

/**
 * GET /api/comments
 * Auth: required
 * Query: { limit?: number (max 100, default 50), offset?: number (default 0) }
 * Returns: 200 { status: 'OK', comments: Comment[], total: number }
 */
router.get('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const limit = Math.min(Number(req.query['limit'] ?? 50), 100);
  const offset = Number(req.query['offset'] ?? 0);
  try {
    const { count, rows } = await Comment.findAndCountAll({
      include: [{ model: User, attributes: ['username'] }],
      limit,
      offset,
    });
    res.json({ status: 'OK', comments: rows, total: count });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * POST /api/comments
 * Auth: required (caller must be the commenter — user_id must match token)
 * Body: { critic_id: number, user_id: number, comment_text: string, parent_comment_id?: number }
 * Returns: 201 { status: 'OK', comment: Comment & { User: { username } } }
 * Errors: 400 missing fields | 403 user_id mismatch
 */
router.post('/', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { critic_id, user_id, comment_text, parent_comment_id } = req.body as {
    critic_id: number;
    user_id: number;
    comment_text: string;
    parent_comment_id?: number | null;
  };

  if (!critic_id || !user_id || !comment_text) {
    res.status(400).json({ status: 'Error', message: 'critic_id, user_id and comment_text are required.' });
    return;
  }

  if (req.decoded!.id !== user_id) {
    res.status(403).json({ status: 'Error', message: 'Cannot post comments as another user.' });
    return;
  }

  try {
    const comment = await Comment.create({
      critic_id,
      user_id,
      comment_text,
      parent_comment_id: parent_comment_id ?? null,
    });
    const full = await Comment.findByPk(comment.comment_id, {
      include: [{ model: User, attributes: ['username'] }],
    });
    res.status(201).json({ status: 'OK', comment: full });
  } catch (e: unknown) {
    next(e);
  }
});

// Specific sub-paths must be registered before /:id

/**
 * GET /api/comments/critics/:critic_id
 * Auth: required
 * Params: { critic_id: number } — the review (kritika) ID
 * Query: { userId?: number, sort?: 'top' | 'new' (default 'top') }
 * Returns: 200 { status: 'OK', comments: EnrichedComment[] }
 *   Each comment includes upvote_count, hasVoted (requires userId), and nested replies[].
 *   Top-level comments sorted by score ('top') or date ('new'). Replies sorted newest-first.
 * Errors: 400 invalid userId
 */
router.get('/critics/:critic_id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const criticId = Number(req.params['critic_id']);
  const rawUserId = req.query['userId'] ? Number(req.query['userId']) : null;
  const sort = (req.query['sort'] as string) ?? 'top';

  // Validate userId before using it in a literal() fragment
  if (rawUserId !== null && (!Number.isInteger(rawUserId) || rawUserId <= 0)) {
    res.status(400).json({ status: 'Error', message: 'Invalid userId.' });
    return;
  }
  const userId = rawUserId;

  try {
    const allComments = await Comment.findAll({
      where: { critic_id: criticId },
      include: [
        { model: User, attributes: ['username'] },
        {
          model: CommentVote,
          attributes: [],
          duplicating: false,
        },
      ],
      attributes: {
        include: [
          [fn('COUNT', col('CommentVotes.vote_id')), 'upvote_count'] as [ReturnType<typeof fn>, string],
          // userId is validated to be a positive integer above — safe to interpolate
          ...(userId !== null
            ? [[literal(`MAX(CASE WHEN \`CommentVotes\`.\`user_id\` = ${userId} THEN 1 ELSE 0 END)`), 'hasVoted'] as [ReturnType<typeof literal>, string]]
            : []),
        ],
      },
      group: ['Comment.comment_id', 'User.user_id'],
      order: [['created_at', 'DESC']],
      subQuery: false,
    });

    // Enrich with vote info
    type EnrichedComment = {
      comment_id: number;
      parent_comment_id: number | null;
      created_at: string;
      upvote_count: number;
      hasVoted: boolean;
      replies: EnrichedComment[];
      [key: string]: unknown;
    };

    const enriched: EnrichedComment[] = allComments.map((c) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const j = c.toJSON() as any;
      return {
        ...j,
        upvote_count: Number(j.upvote_count ?? 0),
        hasVoted: userId !== null ? Boolean(Number(j.hasVoted)) : false,
        replies: [],
      };
    });

    // Build tree: attach replies to their parent
    const byId = new Map(enriched.map((c) => [c.comment_id, c]));
    const topLevel: EnrichedComment[] = [];

    for (const c of enriched) {
      if (c.parent_comment_id) {
        const parent = byId.get(c.parent_comment_id);
        if (parent) parent.replies.push(c);
      } else {
        topLevel.push(c);
      }
    }

    // Sort top-level (replies are already newest-first from the DB query)
    if (sort === 'top') {
      topLevel.sort(
        (a, b) =>
          b.upvote_count - a.upvote_count ||
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }

    res.json({ status: 'OK', comments: topLevel });
  } catch (e: unknown) {
    next(e);
  }
});

// Vote routes registered before /:id to avoid route shadowing

/**
 * POST /api/comments/:id/vote
 * Auth: required (vote is cast as the authenticated user — body user_id is ignored)
 * Params: { id: number } — comment ID
 * Returns: 201 { status: 'OK' }
 * Errors: 409 already voted
 */
router.post('/:id/vote', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const commentId = Number(req.params['id']);
  // Always use the authenticated user's id — ignore any body user_id
  const user_id = req.decoded!.id;

  try {
    const existing = await CommentVote.findOne({ where: { comment_id: commentId, user_id } });
    if (existing) {
      res.status(409).json({ status: 'Error', message: 'Already voted.' });
      return;
    }
    await CommentVote.create({ comment_id: commentId, user_id });
    res.status(201).json({ status: 'OK' });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/comments/:id/vote
 * Auth: required (removes the authenticated user's own vote — body user_id is ignored)
 * Params: { id: number } — comment ID
 * Returns: 200 { status: 'OK' }
 * Errors: 404 vote not found
 */
router.delete('/:id/vote', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const commentId = Number(req.params['id']);
  // Always use the authenticated user's id — ignore any body user_id
  const user_id = req.decoded!.id;

  try {
    const deleted = await CommentVote.destroy({ where: { comment_id: commentId, user_id } });
    if (deleted) {
      res.json({ status: 'OK' });
    } else {
      res.status(404).json({ status: 'Error', message: 'Vote not found.' });
    }
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * GET /api/comments/:id
 * Auth: required
 * Params: { id: number }
 * Returns: 200 { status: 'OK', comment: Comment & { User: { username } } }
 * Errors: 404 comment not found
 */
router.get('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const comment = await Comment.findByPk(req.params['id'], {
      include: [{ model: User, attributes: ['username'] }],
    });
    if (!comment) {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
      return;
    }
    res.json({ status: 'OK', comment });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * PUT /api/comments/:id
 * Auth: required (own comment only)
 * Params: { id: number }
 * Body: { comment_text: string }
 * Returns: 200 { status: 'OK', message: string }
 * Errors: 400 missing comment_text | 403 forbidden | 404 comment not found
 */
router.put('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const { comment_text } = req.body as { comment_text?: string };
  if (!comment_text) {
    res.status(400).json({ status: 'Error', message: 'comment_text is required.' });
    return;
  }

  try {
    const comment = await Comment.findByPk(Number(req.params['id']));
    if (!comment) {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
      return;
    }

    if ((comment as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    await comment.update({ comment_text });
    res.json({ status: 'OK', message: 'Comment updated successfully.' });
  } catch (e: unknown) {
    next(e);
  }
});

/**
 * DELETE /api/comments/:id
 * Auth: required (own comment only)
 * Params: { id: number }
 * Returns: 200 { status: 'OK', message: string }
 * Errors: 403 forbidden | 404 comment not found
 * Note: cascades — all upvotes on this comment are deleted first.
 */
router.delete('/:id', async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const commentId = Number(req.params['id']);
    const comment = await Comment.findByPk(commentId);
    if (!comment) {
      res.status(404).json({ status: 'Error', message: 'Comment not found.' });
      return;
    }

    if ((comment as unknown as { user_id: number }).user_id !== req.decoded!.id) {
      res.status(403).json({ status: 'Error', message: 'Forbidden.' });
      return;
    }

    // Clean up votes before deleting the comment
    await CommentVote.destroy({ where: { comment_id: commentId } });
    await comment.destroy();
    res.json({ status: 'OK', message: 'Comment deleted successfully.' });
  } catch (e: unknown) {
    next(e);
  }
});

export default router;
