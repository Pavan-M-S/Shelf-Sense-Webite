import { getApps, getApp, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAnalytics, isSupported as isAnalyticsSupported } from 'firebase/analytics';

/**
 * Safely resolves local Firebase and Admin configuration from the gitignored
 * `src/config/secrets.local.js` file, with optional Vite env variable fallback.
 * Never throws if `secrets.local.js` has not been created yet locally.
 */
export function resolveLocalConfig() {
  let localModule = null;
  try {
    const modules = import.meta.glob('./secrets.local.js', { eager: true });
    localModule = modules['./secrets.local.js'] || Object.values(modules)[0] || null;
  } catch {
    localModule = null;
  }

  // Direct static `import.meta.env.VITE_*` property accesses are required so Vite
  // statically inlines Environment Variables during `vite build` (e.g. on Vercel/Netlify).
  let envApiKey = '';
  let envAuthDomain = '';
  let envProjectId = '';
  let envStorageBucket = '';
  let envMessagingSenderId = '';
  let envAppId = '';
  let envMeasurementId = '';
  let envAdminPasscode = '';
  let envAdminTimeout = '';
  let envRegion = '';
  try {
    envApiKey = import.meta.env.VITE_FIREBASE_API_KEY || '';
    envAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '';
    envProjectId = import.meta.env.VITE_FIREBASE_PROJECT_ID || '';
    envStorageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '';
    envMessagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '';
    envAppId = import.meta.env.VITE_FIREBASE_APP_ID || '';
    envMeasurementId = import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '';
    envAdminPasscode = import.meta.env.VITE_ADMIN_PASSCODE || '';
    envAdminTimeout = import.meta.env.VITE_ADMIN_SESSION_TIMEOUT_MINUTES || '';
    envRegion = import.meta.env.VITE_FIRESTORE_REGION || '';
  } catch {
    // Non-Vite environment (e.g., React Native / Node)
  }

  const firebaseFromFile = localModule?.FIREBASE_CONFIG || null;
  const firebaseFromEnv =
    envApiKey && envProjectId
      ? {
          apiKey: envApiKey,
          authDomain: envAuthDomain || `${envProjectId}.firebaseapp.com`,
          projectId: envProjectId,
          storageBucket: envStorageBucket || `${envProjectId}.firebasestorage.app`,
          messagingSenderId: envMessagingSenderId,
          appId: envAppId,
          measurementId: envMeasurementId,
        }
      : null;

  const firebaseConfig = firebaseFromFile || firebaseFromEnv;
  const hasValidFirebase = Boolean(
    firebaseConfig &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      !String(firebaseConfig.apiKey).startsWith('YOUR_')
  );

  const adminConfig =
    localModule?.ADMIN_CONFIG ||
    (envAdminPasscode
      ? {
          passcode: envAdminPasscode,
          sessionTimeoutMinutes: Number(envAdminTimeout) || 60,
        }
      : null);

  return {
    hasLocalSecretsFile: Boolean(localModule),
    hasValidFirebase,
    firebaseConfig,
    adminConfig,
    region: envRegion || 'eur3',
  };
}

let cachedServices = null;

/**
 * Initializes or returns singleton Firebase App, Cloud Firestore, and optional Analytics.
 * Designed to be reusable across Web and React Native environments.
 *
 * @param {object} [overrideFirebaseConfig] Optional Firebase config for React Native or tests
 */
export function getFirebaseServices(overrideFirebaseConfig = null) {
  if (cachedServices && !overrideFirebaseConfig) {
    return cachedServices;
  }

  const resolved = resolveLocalConfig();
  const config = overrideFirebaseConfig || resolved.firebaseConfig;

  if (!config || !config.apiKey || !config.projectId) {
    return {
      app: null,
      db: null,
      analytics: null,
      isConfigured: false,
      projectId: null,
      region: resolved.region,
      error: 'Missing src/config/secrets.local.js. Copy src/config/secrets.example.js to src/config/secrets.local.js.',
    };
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const db = getFirestore(app);

  const services = {
    app,
    db,
    analytics: null,
    isConfigured: true,
    projectId: config.projectId,
    region: resolved.region,
    error: null,
  };

  const host = typeof window !== 'undefined' ? window.location?.hostname || '' : '';
  const isLocalHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local');

  let allowLocalAnalytics = false;
  try {
    allowLocalAnalytics = import.meta.env.VITE_ENABLE_ANALYTICS === 'true';
  } catch {
    allowLocalAnalytics = false;
  }

  if (
    typeof window !== 'undefined' &&
    config.measurementId &&
    (!isLocalHost || allowLocalAnalytics)
  ) {
    isAnalyticsSupported()
      .then((supported) => {
        if (supported) {
          services.analytics = getAnalytics(app);
        }
      })
      .catch(() => {
        // Ignore analytics initialization failures (e.g., privacy blockers)
      });
  }

  if (!overrideFirebaseConfig) {
    cachedServices = services;
  }

  return services;
}
