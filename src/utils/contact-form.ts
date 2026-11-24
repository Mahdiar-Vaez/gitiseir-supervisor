export interface ContactFormInput {
  name: string;
  family: string;
  content: string;
  phoneNumber?: string | null;
  email?: string | null;
  subjectLabel?: string | null;
}

export interface ValidatedContactPayload {
  name: string;
  family: string;
  content: string;
  phoneNumber: string;
  email: string;
}

export interface ContactValidationResult {
  valid: boolean;
  errorMessage?: string;
  payload?: ValidatedContactPayload;
}

const DIGIT_MAP: Record<string, string> = {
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

function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (ch) => DIGIT_MAP[ch] ?? ch);
}

/**
 * Validates and builds the POST /api/Contacts request body with Persian error messages.
 */
export function validateAndBuildContactPayload(
  input: ContactFormInput
): ContactValidationResult {
  const cleanName = (input.name || '').trim();
  const cleanFamily = (input.family || '').trim();
  const cleanBody = (input.content || '').trim();
  const cleanPhone = toLatinDigits((input.phoneNumber || '').trim());
  const cleanEmail = (input.email || '').trim();
  const cleanSubject = (input.subjectLabel || '').trim();

  if (!cleanName || !cleanFamily) {
    return {
      valid: false,
      errorMessage: 'لطفاً نام و نام خانوادگی خود را وارد کنید.',
    };
  }

  if (!cleanBody) {
    return {
      valid: false,
      errorMessage: 'لطفاً متن پیام خود را وارد کنید.',
    };
  }

  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return {
      valid: false,
      errorMessage: 'نشانی ایمیل واردشده معتبر نیست.',
    };
  }

  const formattedContent = cleanSubject
    ? `موضوع: ${cleanSubject} - ${cleanBody}`
    : cleanBody;

  return {
    valid: true,
    payload: {
      name: cleanName,
      family: cleanFamily,
      content: formattedContent,
      phoneNumber: cleanPhone,
      email: cleanEmail,
    },
  };
}
