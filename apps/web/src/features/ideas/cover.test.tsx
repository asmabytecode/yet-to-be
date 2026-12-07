import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeIdea } from '../../test/community';
import { IdeaCover } from './cover';

describe('обкладинка ідеї', () => {
  it('якщо фото не відкрилося, показує намальований постер', () => {
    const idea = makeIdea({ cover: { md: '/media/missing.webp', width: 800, height: 400 } });
    const { container } = render(<IdeaCover idea={idea} />);
    const photo = container.querySelector('img');
    expect(photo).toHaveAttribute('src', '/media/missing.webp');
    if (photo) fireEvent.error(photo);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).not.toBeNull();
  });
});
