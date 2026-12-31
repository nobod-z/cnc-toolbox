/** Text editing done by the on-screen keypad. Validation stays in input.ts. */

/** Also the maxLength of the text inputs. */
export const MAX_INPUT_LENGTH = 12;

/** Rows of three with 7-8-9 on top, as on machine controls and calculators. */
export const KEYS = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '±', '0', '.'] as const;

/** Appends a digit or a decimal point; returns the text unchanged if it cannot. */
export function appendKey(text: string, key: string): string {
  if (text.length >= MAX_INPUT_LENGTH) return text;
  if (key === '.' && /[.,]/.test(text)) return text;
  return text + key;
}

export function eraseKey(text: string): string {
  return text.slice(0, -1);
}
