// Shared phone normalization for Indian mobile numbers.
// Accepts: +91XXXXXXXXXX, 91XXXXXXXXXX, XXXXXXXXXX (with spaces/dashes/parens).
// Returns clean 10-digit number; flags whether a country-code prefix was stripped.

export interface PhoneNormalizeResult {
  /** 10-digit cleaned number, or "" if input was empty */
  clean: string;
  /** Original raw input (trimmed) */
  original: string;
  /** True if +91 / 91 prefix was detected and stripped */
  hadCountryCode: boolean;
  /** True if clean is a valid 10-digit Indian mobile starting with 6-9 */
  valid: boolean;
}

export function normalizeIndianPhone(input: string | undefined | null): PhoneNormalizeResult {
  const original = (input ?? "").trim();
  // Strip all non-digit chars except leading +
  let digits = original.replace(/[^\d+]/g, "");
  let hadCountryCode = false;

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
    hadCountryCode = true;
  } else if (digits.startsWith("+")) {
    digits = digits.slice(1);
  }
  // Pure digits now
  digits = digits.replace(/\D/g, "");

  // 12-digit starting with 91 → strip
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
    hadCountryCode = true;
  }
  // 11-digit starting with 0 (rare) → strip leading zero
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  const valid = /^[6-9]\d{9}$/.test(digits);
  return { clean: digits, original, hadCountryCode, valid };
}
