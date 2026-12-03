import { useState, useEffect, useCallback } from 'react';

/**
 * Hook para monitorar status de conexão e sincronização offline.
 * Escuta mensagens do Service Worker e eventos online/offline.
 */
export function useOfflineSync() {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handler = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_COMPLETE') {
        setSyncing(false);
        setLastSync(new Date(event.data.timestamp));
      }
    };
    navigator.serviceWorker.addEventListener('message', handler);
    return () => navigator.serviceWorker.removeEventListener('message', handler);
  }, []);

  /** Força sincronização manual da fila offline */
  const syncNow = useCallback(async () => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration('/');
    if (reg?.active) {
      setSyncing(true);
      reg.active.postMessage({ type: 'SYNC_NOW' });
    }
  }, []);

  return { isOnline, syncing, lastSync, syncNow };
}
