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

  let env = {};
  try {
    env = import.meta.env || {};
  } catch {
    env = {};
  }

  const firebaseFromFile = localModule?.FIREBASE_CONFIG || null;
  const firebaseFromEnv = env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID
    ? {
        apiKey: env.VITE_FIREBASE_API_KEY,
        authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        projectId: env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || `${env.VITE_FIREBASE_PROJECT_ID}.firebasestorage.app`,
        messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
        appId: env.VITE_FIREBASE_APP_ID || '',
        measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || '',
      }
    : null;

  const firebaseConfig = firebaseFromFile || firebaseFromEnv;
  const hasValidFirebase = Boolean(
    firebaseConfig &&
      firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      !String(firebaseConfig.apiKey).startsWith('YOUR_')
  );

  const adminConfig = localModule?.ADMIN_CONFIG || (
    env.VITE_ADMIN_PASSCODE
      ? {
          passcode: env.VITE_ADMIN_PASSCODE,
          sessionTimeoutMinutes: Number(env.VITE_ADMIN_SESSION_TIMEOUT_MINUTES) || 60,
        }
      : null
  );

  return {
    hasLocalSecretsFile: Boolean(localModule),
    hasValidFirebase,
    firebaseConfig,
    adminConfig,
    region: env.VITE_FIRESTORE_REGION || 'eur3',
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

  if (typeof window !== 'undefined' && config.measurementId) {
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
