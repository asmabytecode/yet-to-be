/**
 * Rewrite у vercel.json веде все на одну функцію й передає справжній шлях у `__path`.
 * Повертає адресу такою, якою її надіслав клієнт. Vercel ще й дописує в query захоплену частину
 * `:path*` як `path`: її теж прибираємо, інакше строга валідація відхиляє запит.
 */
export function originalUrl(url: string): string {
  const parsed = new URL(url, 'http://internal');
  const path = parsed.searchParams.get('__path');
  if (path === null) return url;
  parsed.searchParams.delete('__path');
  parsed.searchParams.delete('path');
  return `/${path.replace(/^\/+/, '')}${parsed.search}`;
}
