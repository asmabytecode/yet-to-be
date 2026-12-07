import { handleSchema } from '@yet-to-be/shared';
import { describe, expect, it } from 'vitest';
import { handleBase } from './handle';

describe('handleBase', () => {
  it.each([
    ['Марта Ковальчук', 'marta.kovalchuk'],
    ['Соломія', 'solomiia'],
    ["  Мар'яна ✨ ", 'mariana'],
    ['Я', 'user'],
    ['🙂🙂', 'user'],
    ['Дуже довге імʼя яке не вміщається в нікнейм', 'duzhe.dovhe.imia.iake'],
  ])('%s → %s', (name, expected) => {
    expect(handleBase(name)).toBe(expected);
    expect(handleSchema.safeParse(handleBase(name)).success).toBe(true);
  });
});
