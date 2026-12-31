import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '../config/firebase.js';
import {
  DEFAULT_ADMIN_PERF_CONFIG,
  sanitizeAdminPerfConfig,
} from '../core/devicePerformance.js';
import { SITE_SETTINGS_COLLECTION } from './useSiteThemeDefault.js';

export const SITE_PERF_DOC_ID = 'performance';

/**
 * Pure React hook (DOM-free) subscribing to `site_settings/performance` in Cloud Firestore
 * so an Admin can customize site-wide default performance tier, blur %, motion %, and feature toggles.
 */
export function useSitePerfDefault(options = {}) {
  const { db: dbOverride = null } = options;

  const services = useMemo(() => {
    if (dbOverride) return { db: dbOverride, isConfigured: true };
    return getFirebaseServices();
  }, [dbOverride]);

  const [globalPerfConfig, setGlobalPerfConfig] = useState({
    ...DEFAULT_ADMIN_PERF_CONFIG,
    exists: false,
    loading: Boolean(services.isConfigured),
    error: null,
  });

  useEffect(() => {
    if (!services.isConfigured || !services.db) {
      setGlobalPerfConfig((prev) => ({ ...prev, loading: false }));
      return undefined;
    }

    const perfDocRef = doc(services.db, SITE_SETTINGS_COLLECTION, SITE_PERF_DOC_ID);
    const unsub = onSnapshot(
      perfDocRef,
      (snap) => {
        if (!snap.exists()) {
          setGlobalPerfConfig({
            ...DEFAULT_ADMIN_PERF_CONFIG,
            exists: false,
            loading: false,
            error: null,
          });
          return;
        }
        const safe = sanitizeAdminPerfConfig(snap.data() || {});
        setGlobalPerfConfig({
          ...safe,
          exists: true,
          loading: false,
          error: null,
        });
      },
      (err) => {
        // Gracefully fall back if `site_settings` rules aren't opened yet
        setGlobalPerfConfig((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Unable to read site_settings/performance',
        }));
      }
    );

    return () => unsub();
  }, [services]);

  const publishGlobalPerfConfig = useCallback(
    async (configInput) => {
      if (!services.db) {
        throw new Error('Firestore is not configured.');
      }
      const safe = sanitizeAdminPerfConfig(configInput);
      const updatedAt = new Date().toISOString();
      const payload = {
        defaultMode: safe.defaultMode,
        blurIntensity: safe.blurIntensity,
        animationIntensity: safe.animationIntensity,
        enableBackdropBlur: safe.enableBackdropBlur,
        enableSnellRefraction: safe.enableSnellRefraction,
        enableScrollParallax: safe.enableScrollParallax,
        enablePointerHighlights: safe.enablePointerHighlights,
        enableScrollReveal: safe.enableScrollReveal,
        updatedAt,
      };
      const perfDocRef = doc(services.db, SITE_SETTINGS_COLLECTION, SITE_PERF_DOC_ID);
      await setDoc(perfDocRef, payload);
      return payload;
    },
    [services]
  );

  return {
    globalPerfConfig,
    publishGlobalPerfConfig,
  };
}
