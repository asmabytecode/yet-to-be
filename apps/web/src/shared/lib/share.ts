/** Копіює в буфер; false, якщо браузер не дозволив. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const shareLink = (url = window.location.href): Promise<boolean> => copyText(url);
