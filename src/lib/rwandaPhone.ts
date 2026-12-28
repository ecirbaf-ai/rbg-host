export type RwandaPhoneResult =
  | { ok: true; normalized: string }
  | { ok: false; error: string };

const SUPPORTED_PREFIXES = ['072', '073', '078', '079'];

export function normalizeRwandaPhone(raw: string): RwandaPhoneResult {
  const cleaned = raw.trim().replace(/[\s-]/g, '').replace(/^\+/, '');

  let national: string;
  if (cleaned.startsWith('250')) {
    national = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith('0')) {
    national = cleaned;
  } else {
    return {
      ok: false,
      error: 'Enter a Rwanda mobile number starting with 07 or 250.',
    };
  }

  if (!/^07\d{8}$/.test(national)) {
    return {
      ok: false,
      error: 'Enter 10 digits in 07XXXXXXXX format, or 12 digits in 2507XXXXXXXX or +2507XXXXXXXX format.',
    };
  }

  const prefix = national.slice(0, 3);
  if (!SUPPORTED_PREFIXES.includes(prefix)) {
    return {
      ok: false,
      error: 'Use a supported Rwanda mobile prefix: 072, 073, 078 or 079.',
    };
  }

  return { ok: true, normalized: `+250${national.slice(1)}` };
}
