import { describe, expect, it } from 'vitest';
import { COMMENT_MAX_LENGTH, createCommentSchema } from './comments';

describe('createCommentSchema', () => {
  it('trims text and rejects empty, too long and unknown fields', () => {
    expect(createCommentSchema.parse({ body: '  Буду!  ' })).toEqual({ body: 'Буду!' });
    expect(createCommentSchema.safeParse({ body: '   ' }).success).toBe(false);
    expect(
      createCommentSchema.safeParse({ body: 'a'.repeat(COMMENT_MAX_LENGTH + 1) }).success,
    ).toBe(false);
    expect(createCommentSchema.safeParse({ body: 'ок', userId: 'x' }).success).toBe(false);
  });
});
