import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseServices } from '../config/firebase.js';
import { normalizeDocument } from '../core/schemas.js';

/**
 * Pure React hook (DOM-free, React Native compatible) subscribing to a Cloud Firestore
 * root collection via real-time `onSnapshot` listeners and providing CRUD operations.
 *
 * @param {string} collectionName Exact Firestore root collection name
 * @param {{ db?: object, enabled?: boolean }} [options]
 */
export function useFirestoreCollection(collectionName, options = {}) {
  const { db: dbOverride = null, enabled = true } = options;

  const services = useMemo(() => {
    if (dbOverride) {
      return { db: dbOverride, isConfigured: true, projectId: 'custom', region: 'eur3', error: null };
    }
    return getFirebaseServices();
  }, [dbOverride]);

  const [state, setState] = useState(() => ({
    data: [],
    loading: Boolean(enabled && services.isConfigured),
    error: services.isConfigured ? null : services.error,
    syncedAt: null,
    fromCache: false,
    hasPendingWrites: false,
    isConnected: false,
  }));

  useEffect(() => {
    if (!enabled || !services.isConfigured || !services.db) {
      setState((prev) => ({
        ...prev,
        loading: false,
        isConnected: false,
        error: services.isConfigured ? null : services.error,
      }));
      return undefined;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    const colRef = collection(services.db, collectionName);
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const docs = snapshot.docs
          .filter((snap) => {
            const raw = snap.data() || {};
            // Defensive guard: never treat the `library_logs/records` container metadata doc as a log row
            if (snap.id === 'records' && raw.collections && !raw.eventType) {
              return false;
            }
            return true;
          })
          .map((snap) => normalizeDocument(collectionName, snap.id, snap.data()));

        setState({
          data: docs,
          loading: false,
          error: null,
          syncedAt: Date.now(),
          fromCache: Boolean(snapshot.metadata?.fromCache),
          hasPendingWrites: Boolean(snapshot.metadata?.hasPendingWrites),
          isConnected: true,
        });
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          loading: false,
          isConnected: false,
          error: err?.message || `Failed to subscribe to ${collectionName}`,
        }));
      }
    );

    return () => unsubscribe();
  }, [collectionName, enabled, services]);

  const addDocument = useCallback(
    async (docId, payload, { overwrite = false } = {}) => {
      if (!services.db) {
        throw new Error(services.error || 'Firestore is not configured.');
      }
      const cleanId = String(docId ?? '').trim();
      if (!cleanId) {
        throw new Error('Document ID is required.');
      }
      const docRef = doc(services.db, collectionName, cleanId);
      if (!overwrite) {
        const existing = await getDoc(docRef);
        if (existing.exists()) {
          throw new Error(`Document "${cleanId}" already exists in ${collectionName}. Use Edit to modify it.`);
        }
      }
      await setDoc(docRef, payload);
      return cleanId;
    },
    [collectionName, services]
  );

  const updateDocument = useCallback(
    async (docId, partialPayload, { deleteFields = [] } = {}) => {
      if (!services.db) {
        throw new Error(services.error || 'Firestore is not configured.');
      }
      const cleanId = String(docId ?? '').trim();
      if (!cleanId) {
        throw new Error('Document ID is required for update.');
      }
      const docRef = doc(services.db, collectionName, cleanId);
      const nextPayload = { ...(partialPayload || {}) };
      deleteFields.forEach((field) => {
        if (field) {
          nextPayload[field] = deleteField();
        }
      });
      await updateDoc(docRef, nextPayload);
      return cleanId;
    },
    [collectionName, services]
  );

  const deleteDocument = useCallback(
    async (docId) => {
      if (!services.db) {
        throw new Error(services.error || 'Firestore is not configured.');
      }
      const cleanId = String(docId ?? '').trim();
      if (!cleanId) {
        throw new Error('Document ID is required for deletion.');
      }
      const docRef = doc(services.db, collectionName, cleanId);
      await deleteDoc(docRef);
      return cleanId;
    },
    [collectionName, services]
  );

  const bulkDeleteDocuments = useCallback(
    async (docIds = []) => {
      if (!services.db) {
        throw new Error(services.error || 'Firestore is not configured.');
      }
      const uniqueIds = Array.from(
        new Set(docIds.map((id) => String(id ?? '').trim()).filter(Boolean))
      );
      if (uniqueIds.length === 0) return 0;

      // Firestore writeBatch limit is 500 operations; chunk conservatively at 450.
      const CHUNK_SIZE = 450;
      for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
        const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(services.db);
        for (const id of chunk) {
          batch.delete(doc(services.db, collectionName, id));
        }
        await batch.commit();
      }
      return uniqueIds.length;
    },
    [collectionName, services]
  );

  return {
    ...state,
    collectionName,
    isConfigured: services.isConfigured,
    projectId: services.projectId,
    region: services.region,
    addDocument,
    updateDocument,
    deleteDocument,
    bulkDeleteDocuments,
  };
}
