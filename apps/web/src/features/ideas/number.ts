export const ideaNumber = (value: number): string =>
  value === 0 ? 'нова' : String(value).padStart(4, '0');
