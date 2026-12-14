import { resolveLocalConfig } from '../config/firebase.js';

const ADMIN_SESSION_KEY = 'shelfsense.admin.session.v1';
const memoryStore = new Map();

const defaultMemoryStorage = {
  getItem(key) {
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  },
  setItem(key, value) {
    memoryStore.set(key, String(value));
  },
  removeItem(key) {
    memoryStore.delete(key);
  },
};

function constantTimeEquals(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }
  const lenA = a.length;
  const lenB = b.length;
  const maxLen = Math.max(lenA, lenB);
  let mismatch = lenA ^ lenB;
  for (let i = 0; i < maxLen; i += 1) {
    const codeA = i < lenA ? a.charCodeAt(i) : 0;
    const codeB = i < lenB ? b.charCodeAt(i) : 0;
    mismatch |= codeA ^ codeB;
  }
  return mismatch === 0;
}

/**
 * Checks whether local developer secrets (`src/config/secrets.local.js` or env overrides)
 * are configured and ready for passcode authentication.
 *
 * @param {object} [adminConfigOverride] Optional override for testing or React Native
 */
export function getAdminAuthStatus(adminConfigOverride = null) {
  const config = adminConfigOverride || resolveLocalConfig().adminConfig;
  const passcode = config?.passcode;
  const isPlaceholder =
    !passcode ||
    typeof passcode !== 'string' ||
    passcode.trim().length === 0 ||
    passcode === 'CHANGE_ME_LOCAL_PASSCODE';

  return {
    configured: !isPlaceholder,
    sessionTimeoutMinutes:
      Number.isFinite(Number(config?.sessionTimeoutMinutes)) && Number(config.sessionTimeoutMinutes) > 0
        ? Number(config.sessionTimeoutMinutes)
        : 60,
  };
}

/**
 * Validates a user-entered developer passcode against the local gitignored secret
 * (`src/config/secrets.local.js`) without ever embedding passcodes in UI code.
 *
 * @param {string} input Passcode entered by the user
 * @param {object} [adminConfigOverride] Optional override for unit tests or React Native
 */
export function verifyAdminPasscode(input, adminConfigOverride = null) {
  const config = adminConfigOverride || resolveLocalConfig().adminConfig;
  const status = getAdminAuthStatus(config);

  if (!status.configured) {
    return {
      valid: false,
      configured: false,
      reason: 'LOCAL_SECRETS_MISSING',
      sessionTimeoutMinutes: status.sessionTimeoutMinutes,
      message:
        'Local secrets file not configured. Copy src/config/secrets.example.js to src/config/secrets.local.js and set ADMIN_CONFIG.passcode.',
    };
  }

  if (typeof input !== 'string' || input.length === 0) {
    return {
      valid: false,
      configured: true,
      reason: 'EMPTY_INPUT',
      sessionTimeoutMinutes: status.sessionTimeoutMinutes,
      message: 'Enter the developer passcode to unlock write access.',
    };
  }

  const matches = constantTimeEquals(input, config.passcode);

  if (!matches) {
    return {
      valid: false,
      configured: true,
      reason: 'INVALID_PASSCODE',
      sessionTimeoutMinutes: status.sessionTimeoutMinutes,
      message: 'Incorrect passcode. Read-only mode remains active.',
    };
  }

  return {
    valid: true,
    configured: true,
    reason: 'AUTHENTICATED',
    sessionTimeoutMinutes: status.sessionTimeoutMinutes,
    message: 'Developer Admin write mode unlocked.',
  };
}

/**
 * Persists an unlocked admin session using an injected storage adapter (or memory fallback).
 */
export function createAdminSession(timeoutMinutes = 60, storage = defaultMemoryStorage, now = Date.now()) {
  const safeMinutes = Number.isFinite(Number(timeoutMinutes)) && Number(timeoutMinutes) > 0
    ? Number(timeoutMinutes)
    : 60;
  const session = {
    unlocked: true,
    unlockedAt: now,
    expiresAt: now + safeMinutes * 60 * 1000,
  };
  try {
    storage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage quota errors
  }
  return session;
}

/**
 * Reads and validates an existing admin session without using any browser globals directly.
 */
export function readAdminSession(storage = defaultMemoryStorage, now = Date.now()) {
  try {
    const raw = storage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.unlocked || !Number.isFinite(parsed?.expiresAt)) {
      return null;
    }
    if (now >= parsed.expiresAt) {
      storage.removeItem(ADMIN_SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearAdminSession(storage = defaultMemoryStorage) {
  try {
    storage.removeItem(ADMIN_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
