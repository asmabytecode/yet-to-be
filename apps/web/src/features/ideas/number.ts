/** Номер флаєра «0042»; 0 — ще не опублікована ідея в перегляді. */
export const ideaNumber = (value: number): string =>
  value === 0 ? 'нова' : String(value).padStart(4, '0');
