export function originalUrl(url: string): string {
  const parsed = new URL(url, 'http://internal');
  const path = parsed.searchParams.get('__path');
  if (path === null) return url;
  parsed.searchParams.delete('__path');
  parsed.searchParams.delete('path');
  return `/${path.replace(/^\/+/, '')}${parsed.search}`;
}
