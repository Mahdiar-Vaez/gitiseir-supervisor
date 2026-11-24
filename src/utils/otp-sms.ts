const PERSIAN_DIGIT_MAP: Record<string, string> = {
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

/**
 * Normalizes Persian and Arabic-Indic numerals in a string to ASCII digits.
 */
export function normalizeSmsDigits(input: string | null | undefined): string {
  if (!input) return '';
  return String(input).replace(/[۰-۹٠-٩]/g, (ch) => PERSIAN_DIGIT_MAP[ch] ?? ch);
}

/**
 * Extracts a numeric OTP code of exact expectedLength from an SMS body.
 * Ignores longer sequences (such as phone numbers) and shorter sequences (such as times/codes).
 */
export function extractOtpCodeFromSms(
  message: string | null | undefined,
  expectedLength = 6
): string | null {
  if (!message || expectedLength <= 0) return null;
  const normalized = normalizeSmsDigits(message);
  const digitGroups = normalized.match(/\d+/g);
  if (!digitGroups) return null;

  const exactMatch = digitGroups.find((group) => group.length === expectedLength);
  return exactMatch ?? null;
}
