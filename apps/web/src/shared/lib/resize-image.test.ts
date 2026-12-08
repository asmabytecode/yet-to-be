import { afterEach, describe, expect, it, vi } from 'vitest';
import { resizeImage, targetSize } from '@yet-to-be/ui';

const photo = () => new File(['x'], 'photo.jpg', { type: 'image/jpeg' });

describe('resizeImage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('зменшує за довшою стороною', () => {
    expect(targetSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(targetSize(800, 600)).toBeNull();
  });

  it('віддає зменшену копію великого фото', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 3200, height: 1600 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => {
      done(new Blob(['y'], { type: 'image/webp' }));
    });
    const result = await resizeImage(photo());
    expect(result.name).toBe('photo.webp');
  });

  it('без підтримки webp (Safari) віддає jpeg, а не великий png', async () => {
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 3200, height: 1600 }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done, type) => {
      done(new Blob(['y'], { type: type === 'image/jpeg' ? type : 'image/png' }));
    });
    const result = await resizeImage(photo());
    expect(result.name).toBe('photo.jpg');
    expect(result.type).toBe('image/jpeg');
  });

  it('лишає оригінал, коли фото мале або браузер не впорався', async () => {
    const original = photo();
    vi.stubGlobal('createImageBitmap', () => Promise.resolve({ width: 100, height: 100 }));
    expect(await resizeImage(original)).toBe(original);
    vi.stubGlobal('createImageBitmap', () => Promise.reject(new Error('bad')));
    expect(await resizeImage(original)).toBe(original);
  });
});
