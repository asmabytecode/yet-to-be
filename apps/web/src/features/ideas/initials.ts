export const initials = (name: string): string =>
  name
    .replace(/[«»"]/g, '')
    .split(/\s+/)
    .map((word) => word.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
