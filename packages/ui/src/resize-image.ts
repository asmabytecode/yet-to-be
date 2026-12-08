const MAX_SIDE = 1600;

/** Новий розмір або null, якщо фото й так не більше за межу. */
export function targetSize(width: number, height: number) {
  const scale = MAX_SIDE / Math.max(width, height);
  if (scale >= 1) return null;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * Зменшує фото до ~1600 px перед завантаженням. Якщо браузер не вміє — віддає оригінал:
 * сервер усе одно перевіряє й перекодовує файл.
 */
export async function resizeImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const size = targetSize(bitmap.width, bitmap.height);
    if (size === null) return file;
    const canvas = Object.assign(document.createElement('canvas'), size);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.85);
    });
    if (blob === null) return file;
    // Safari замість webp віддає png — назва має відповідати вмісту.
    const extension = blob.type === 'image/webp' ? 'webp' : 'png';
    const name = `${file.name.replace(/\.[^.]*$/, '')}.${extension}`;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  }
}

/**
 * Прев'ю щойно вибраного файлу, ще до перевірки на сервері. `data:`, а не `blob:`: так дозволяє CSP.
 */
export function readPreview(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve(reader.result as string);
    };
    reader.onerror = () => {
      reject(new Error('Cannot read the file'));
    };
    reader.readAsDataURL(file);
  });
}
