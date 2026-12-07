import { z } from 'zod';
import { safeText } from './text';

export const COMMENT_MAX_LENGTH = 1000;

export const createCommentSchema = z.strictObject({
  body: safeText({ min: 1, max: COMMENT_MAX_LENGTH, multiline: true }),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

/** Публічний коментар: лише ім'я й нікнейм автора, без внутрішніх ідентифікаторів. */
export const commentDtoSchema = z.object({
  id: z.string(),
  authorName: z.string(),
  authorHandle: z.string(),
  body: z.string(),
  createdAt: z.string(),
});
export type CommentDto = z.infer<typeof commentDtoSchema>;
