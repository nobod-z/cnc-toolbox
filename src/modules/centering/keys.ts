/** Text editing done by the on-screen keypad. Validation stays in input.ts. */

/** Also the maxLength of the text inputs. */
export const MAX_INPUT_LENGTH = 12;

export const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '±', '0', '.'] as const;

/** Appends a digit or a decimal point; returns the text unchanged if it cannot. */
export function appendKey(text: string, key: string): string {
  if (text.length >= MAX_INPUT_LENGTH) return text;
  if (key === '.' && /[.,]/.test(text)) return text;
  return text + key;
}

export function eraseKey(text: string): string {
  return text.slice(0, -1);
}
