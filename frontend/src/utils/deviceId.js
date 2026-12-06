const DEVICE_ID_STORAGE_KEY = "floodwatch_device_id";

function generateFallbackUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

/**
 * Return a persistent anonymous device_id stored in localStorage.
 * Used for anti-abuse rate limiting and one-confirmation-per-device checks.
 */
export function getOrCreateDeviceId() {
  try {
    const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim().length >= 8) {
      return existing;
    }
    const created =
      typeof window.crypto?.randomUUID === "function"
        ? window.crypto.randomUUID()
        : generateFallbackUuid();
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, created);
    return created;
  } catch {
    // Fallback if storage is restricted in private browsing.
    return typeof window.crypto?.randomUUID === "function"
      ? window.crypto.randomUUID()
      : generateFallbackUuid();
  }
}
