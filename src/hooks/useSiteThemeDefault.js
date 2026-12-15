import { useCallback, useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseServices } from '../config/firebase.js';
import {
  DEFAULT_THEME_BY_MODE,
  THEME_MODES,
  getThemeById,
} from '../core/themes.js';

export const SITE_SETTINGS_COLLECTION = 'site_settings';
export const SITE_THEME_DOC_ID = 'theme';

/**
 * Pure React hook (DOM-free) subscribing to `site_settings/theme` in Cloud Firestore
 * so an Admin can broadcast a global default Dark/Light color theme to all visitors.
 */
export function useSiteThemeDefault(options = {}) {
  const { db: dbOverride = null } = options;

  const services = useMemo(() => {
    if (dbOverride) return { db: dbOverride, isConfigured: true };
    return getFirebaseServices();
  }, [dbOverride]);

  const [globalDefault, setGlobalDefault] = useState({
    mode: THEME_MODES.DARK,
    themeId: DEFAULT_THEME_BY_MODE[THEME_MODES.DARK],
    updatedAt: null,
    exists: false,
    loading: Boolean(services.isConfigured),
    error: null,
  });

  useEffect(() => {
    if (!services.isConfigured || !services.db) {
      setGlobalDefault((prev) => ({ ...prev, loading: false }));
      return undefined;
    }

    const themeDocRef = doc(services.db, SITE_SETTINGS_COLLECTION, SITE_THEME_DOC_ID);
    const unsub = onSnapshot(
      themeDocRef,
      (snap) => {
        if (!snap.exists()) {
          setGlobalDefault({
            mode: THEME_MODES.DARK,
            themeId: DEFAULT_THEME_BY_MODE[THEME_MODES.DARK],
            updatedAt: null,
            exists: false,
            loading: false,
            error: null,
          });
          return;
        }
        const data = snap.data() || {};
        const mode =
          data.mode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
        const resolved = getThemeById(mode, data.themeId);
        setGlobalDefault({
          mode,
          themeId: resolved.id,
          updatedAt: data.updatedAt || null,
          exists: true,
          loading: false,
          error: null,
        });
      },
      (err) => {
        // Gracefully fall back if `site_settings` rules aren't opened yet
        setGlobalDefault((prev) => ({
          ...prev,
          loading: false,
          error: err?.message || 'Unable to read site_settings/theme',
        }));
      }
    );

    return () => unsub();
  }, [services]);

  const publishGlobalThemeDefault = useCallback(
    async (mode, themeId) => {
      if (!services.db) {
        throw new Error('Firestore is not configured.');
      }
      const safeMode =
        mode === THEME_MODES.LIGHT ? THEME_MODES.LIGHT : THEME_MODES.DARK;
      const safeTheme = getThemeById(safeMode, themeId);
      const updatedAt = new Date().toISOString();
      const themeDocRef = doc(services.db, SITE_SETTINGS_COLLECTION, SITE_THEME_DOC_ID);
      await setDoc(themeDocRef, {
        mode: safeMode,
        themeId: safeTheme.id,
        updatedAt,
      });
      return { mode: safeMode, themeId: safeTheme.id, updatedAt };
    },
    [services]
  );

  return {
    globalDefault,
    publishGlobalThemeDefault,
  };
}
