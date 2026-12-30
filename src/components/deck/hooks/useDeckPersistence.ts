import { useCallback, useEffect, useRef, useState } from 'react';
import type { RemoteCollaborator } from '../../../types/excalidraw';
import { authorizedFetch } from '../../../services/clientAuth';
import {
  type DeckCollabSession,
  createDeckCollabSession,
} from '../../../utils/deckCollabEngine';
import type { DeckSlide, DeckState } from '../../../utils/deckEngine';
import type { DeckRevisionItem } from '../DeckHistoryModal';

export interface UseDeckCollabOptions {
  sceneId: string;
  userName: string;
  deckStateRef: React.MutableRefObject<DeckState>;
  onApplyRemoteState: (nextState: DeckState) => void;
  enabled?: boolean;
}

export interface DeckSyncConflict {
  preservedSlideIds: string[];
  remoteState: DeckState;
  detectedAt: number;
}

export function useDeckCollab({
  sceneId,
  userName,
  deckStateRef,
  onApplyRemoteState,
  enabled = true,
}: UseDeckCollabOptions) {
  const sessionRef = useRef<DeckCollabSession | null>(null);
  const [collaborators, setCollaborators] = useState<RemoteCollaborator[]>([]);
  const [connected, setConnected] = useState(false);
  const [conflict, setConflict] = useState<DeckSyncConflict | null>(null);

  useEffect(() => {
    if (!enabled || !sceneId || typeof window === 'undefined') return;
    // Skip WS collab auto-connect only if explicitly disabled via flag
    if (window.location.search.includes('nocollab=1')) return;

    let disposed = false;
    try {
      const session = createDeckCollabSession({
        sceneId,
        userName: userName || 'Designer',
        initialDeckState: deckStateRef.current,
        onRemoteDeckState: (nextState, meta) => {
          if (disposed) return;
          if (meta?.preservedSlideIds?.length) {
            setConflict({
              preservedSlideIds: meta.preservedSlideIds,
              remoteState: nextState,
              detectedAt: Date.now(),
            });
          }
          onApplyRemoteState(nextState);
        },
        onPeersChange: (peers) => {
          if (!disposed) setCollaborators(peers);
        },
        onConnectionChange: (isConn) => {
          if (!disposed) setConnected(isConn);
        },
      });
      sessionRef.current = session;
    } catch {
      // Gracefully degrade when WebSocket transport is unavailable
      setConnected(false);
    }

    return () => {
      disposed = true;
      sessionRef.current?.disconnect();
      sessionRef.current = null;
      setCollaborators([]);
      setConnected(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneId, enabled]);

  const pushLocalState = useCallback((next: DeckState) => {
    try {
      sessionRef.current?.pushLocalDeckState(next);
    } catch {
      // ignore transient socket errors
    }
  }, []);

  const broadcastCursor = useCallback(
    (x: number, y: number, selectedIds: string[], slideId?: string) => {
      try {
        sessionRef.current?.sendCursor({ x, y }, selectedIds, slideId);
      } catch {
        // ignore transient socket errors
      }
    },
    []
  );

  const dismissConflict = useCallback(() => setConflict(null), []);

  return {
    collaborators,
    collabConnected: connected,
    syncConflict: conflict,
    dismissConflict,
    pushLocalState,
    broadcastCursor,
  };
}

export function useDeckRevisions(sceneId: string, historyModalOpen: boolean) {
  const [serverRevisions, setServerRevisions] = useState<DeckRevisionItem[]>([]);
  const [revisionsError, setRevisionsError] = useState<string | null>(null);
  const [revisionsLoading, setRevisionsLoading] = useState(false);

  const loadServerRevisions = useCallback(async (deckId: string) => {
    setRevisionsLoading(true);
    setRevisionsError(null);
    try {
      const res = await authorizedFetch(`/api/deck-revisions/${encodeURIComponent(deckId)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json.revisions)) setServerRevisions(json.revisions);
    } catch (err) {
      setRevisionsError(
        err instanceof Error ? err.message : 'Unable to reach revision server.'
      );
    } finally {
      setRevisionsLoading(false);
    }
  }, []);

  const saveServerRevision = useCallback(
    async (deckId: string, label: string, slides: DeckSlide[]) => {
      try {
        const res = await authorizedFetch(`/api/deck-revisions/${encodeURIComponent(deckId)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ label, slides }),
        });
        if (!res.ok) {
          setRevisionsError(`Saved locally (server returned HTTP ${res.status})`);
          return false;
        }
        await loadServerRevisions(deckId);
        return true;
      } catch {
        setRevisionsError('Saved locally; server revision sync unavailable.');
        return false;
      }
    },
    [loadServerRevisions]
  );

  useEffect(() => {
    if (!historyModalOpen) return;
    void loadServerRevisions(sceneId);
  }, [historyModalOpen, sceneId, loadServerRevisions]);

  return {
    serverRevisions,
    revisionsError,
    revisionsLoading,
    loadServerRevisions,
    saveServerRevision,
  };
}
