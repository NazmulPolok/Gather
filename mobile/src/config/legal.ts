export type LegalLinks = {
  privacyUrl: string | null;
  termsUrl: string | null;
  supportEmail: string | null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function httpsUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    return new URL(raw.trim()).protocol === 'https:' ? raw.trim() : null;
  } catch {
    return null;
  }
}

/** Only well-formed https links and a plausible email are accepted; anything else counts as "not set". */
export function parseLegalLinks(raw: {
  privacyUrl?: string;
  termsUrl?: string;
  supportEmail?: string;
}): LegalLinks {
  const email = raw.supportEmail?.trim();
  return {
    privacyUrl: httpsUrl(raw.privacyUrl),
    termsUrl: httpsUrl(raw.termsUrl),
    supportEmail: email && EMAIL.test(email) ? email : null,
  };
}

// EXPO_PUBLIC_* must be referenced statically so Metro can inline it. These are public by definition.
export const legal = parseLegalLinks({
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL,
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL,
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
});
