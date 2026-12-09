const MAX_SIDE = 1600;
const KEEP_BYTES = 3_000_000;

export function targetSize(width: number, height: number) {
  const scale = MAX_SIDE / Math.max(width, height);
  if (scale >= 1) return null;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export async function resizeImage(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function') return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const size = targetSize(bitmap.width, bitmap.height);
    if (size === null && file.size <= KEEP_BYTES) return file;
    const { width, height } = size ?? bitmap;
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    context?.drawImage(bitmap, 0, 0, width, height);
    const encode = (type: string) =>
      new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, type, 0.85);
      });
    let blob = await encode('image/webp');
    if (blob?.type !== 'image/webp') {
      if (context) {
        context.globalCompositeOperation = 'destination-over';
        context.fillStyle = '#fff';
        context.fillRect(0, 0, width, height);
      }
      blob = await encode('image/jpeg');
    }
    if (blob === null) return file;
    const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const name = `${file.name.replace(/\.[^.]*$/, '')}.${extension}`;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  }
}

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
