export const PRIVACY_VERSION = '2026-11-27.2';
export const PRIVACY_STORAGE_KEY = 'xtyres.privacy.v1';
export const PREFERENCE_LIFETIME = 180 * 24 * 60 * 60 * 1000;
export const MARKETING_CHANNELS = ['sms', 'phone', 'whatsapp', 'viber'] as const;
export type MarketingChannel = typeof MARKETING_CHANNELS[number];
export type PrivacyPreferences = { analytics: boolean; maps: boolean; advertising: boolean };
export type SavedPrivacyChoice = PrivacyPreferences & {
  version: string;
  savedAt: number;
  receipt: string | null;
};
export const DENIED: PrivacyPreferences = { analytics: false, maps: false, advertising: false };

export function parsePrivacyChoice(raw: string | null, now = Date.now()): SavedPrivacyChoice | null {
  try {
    const value = JSON.parse(raw || 'null');
    if (!value || value.version !== PRIVACY_VERSION || typeof value.analytics !== 'boolean' ||
      typeof value.maps !== 'boolean' || typeof value.advertising !== 'boolean' || !Number.isFinite(value.savedAt) ||
      value.savedAt > now || now - value.savedAt >= PREFERENCE_LIFETIME ||
      ((value.analytics || value.maps || value.advertising) && !/^[0-9a-f-]{36}$/i.test(value.receipt || ''))) return null;
    return value;
  } catch {
    return null;
  }
}

export function readPrivacyChoice(): SavedPrivacyChoice | null {
  try { return parsePrivacyChoice(localStorage.getItem(PRIVACY_STORAGE_KEY)); } catch { return null; }
}

export function clearOptionalCookies({ analytics = true, advertising = true } = {}) {
  // Remove first-party identifiers from the old unconditional integrations as well.
  const names = document.cookie.split(';').map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => (analytics && /^(_ga|_gid|_gat)/i.test(name)) || (advertising && /^(_gcl|_fbp|_fbc)/i.test(name)) || /^(jv_|jivo)/i.test(name));
  const parts = location.hostname.split('.');
  const domains = ['', ...parts.map((_, index) => `.${parts.slice(index).join('.')}`)];
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; Path=/;${domain ? ` Domain=${domain};` : ''} SameSite=Lax`;
    }
  }
}
