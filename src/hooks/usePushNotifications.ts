import { useCallback } from 'react';

/**
 * Hook para Notificações Push nativas do navegador (Web Notifications API).
 * Para PWA: funciona em Chrome/Edge desktop e Android.
 *
 * Uso:
 *   const { requestPermission, notify, permission } = usePushNotifications();
 */
export function usePushNotifications() {
  const permission =
    typeof Notification !== 'undefined' ? Notification.permission : 'denied';

  /** Solicita permissão ao usuário. Retorna o estado resultante. */
  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof Notification === 'undefined') return 'denied';
    if (Notification.permission === 'granted') return 'granted';
    return Notification.requestPermission();
  }, []);

  /**
   * Dispara uma notificação local via Service Worker (aparece mesmo com a
   * aba em segundo plano) ou via Notification direta como fallback.
   */
  const notify = useCallback(
    async (title: string, options?: NotificationOptions) => {
      if (typeof Notification === 'undefined') return;

      // Solicita permissão se ainda não foi concedida
      const perm =
        Notification.permission === 'granted'
          ? 'granted'
          : await Notification.requestPermission();

      if (perm !== 'granted') return;

      // Preferencialmente via SW para exibir mesmo sem foco
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/');
        if (reg) {
          await reg.showNotification(title, {
            icon: '/icon-192.svg',
            badge: '/icon-192.svg',
            ...(options as NotificationOptions),
          } as NotificationOptions);
          return;
        }
      }

      // Fallback direto
      new Notification(title, {
        icon: '/icon-192.svg',
        ...options,
      });
    },
    []
  );

  return { permission, requestPermission, notify };
}
