/* Service Worker — PDV Lanchonete & Lava-Jato */
const CACHE_NAME    = 'pdv-v2';
const COMANDA_CACHE = 'pdv-comandas-v2';
const SYNC_TAG      = 'pdv-sync-offline';

const PRECACHE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.svg',
  '/icon-512.svg',
  '/favicon.png',
];

const OFFLINE_QUEUE_KEY = 'pdv-offline-queue';

async function getOfflineQueue() {
  const cache = await caches.open(OFFLINE_QUEUE_KEY);
  const keys  = await cache.keys();
  const queue = [];
  for (const key of keys) {
    const resp = await cache.match(key);
    if (resp) {
      try { queue.push({ key: key.url, data: await resp.json() }); } catch { /* skip */ }
    }
  }
  return queue;
}

async function addToOfflineQueue(id, payload) {
  const cache = await caches.open(OFFLINE_QUEUE_KEY);
  await cache.put(
    new Request(`/offline-queue/${id}`),
    new Response(JSON.stringify(payload), { headers: { 'Content-Type': 'application/json' } })
  );
}

async function removeFromOfflineQueue(id) {
  const cache = await caches.open(OFFLINE_QUEUE_KEY);
  await cache.delete(new Request(`/offline-queue/${id}`));
}

/* INSTALL */
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

/* ACTIVATE */
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME && k !== COMANDA_CACHE && k !== OFFLINE_QUEUE_KEY)
          .map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

/* FETCH */
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (!url.protocol.startsWith('http')) return;

  const isSupabase = url.hostname.includes('supabase.co');
  const isComandaPath =
    url.pathname.includes('/rest/v1/comandas') ||
    url.pathname.includes('/rest/v1/comanda_itens') ||
    url.pathname.includes('/rest/v1/fila_veiculos') ||
    url.pathname.includes('/rest/v1/delivery_pedidos');

  /* Comandas GET: Network-First + cache offline */
  if (isSupabase && isComandaPath && request.method === 'GET') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(COMANDA_CACHE).then(c => c.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request, { cacheName: COMANDA_CACHE });
          return cached || new Response('[]', { headers: { 'Content-Type': 'application/json' } });
        })
    );
    return;
  }

  /* Mutations offline (POST/PATCH/DELETE) para comandas */
  if (isSupabase && isComandaPath && request.method !== 'GET') {
    event.respondWith(
      fetch(request.clone()).catch(async () => {
        const body = await request.text().catch(() => '');
        await addToOfflineQueue(Date.now().toString(), {
          url: request.url,
          method: request.method,
          headers: Object.fromEntries(request.headers.entries()),
          body,
          timestamp: Date.now(),
        });
        if ('sync' in self.registration) {
          await self.registration.sync.register(SYNC_TAG);
        }
        return new Response(JSON.stringify({ offline: true, queued: true }), {
          headers: { 'Content-Type': 'application/json' },
          status: 202,
        });
      })
    );
    return;
  }

  /* Outras chamadas Supabase: Network only */
  if (isSupabase) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(JSON.stringify({ error: 'Offline' }), {
          headers: { 'Content-Type': 'application/json' },
          status: 503,
        })
      )
    );
    return;
  }

  /* Assets estáticos: Cache-First */
  if (
    request.destination === 'script' ||
    request.destination === 'style' ||
    request.destination === 'image' ||
    request.destination === 'font' ||
    url.pathname.match(/\.(js|css|png|svg|ico|woff2?|ttf)$/)
  ) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(response => {
          if (!response || response.status !== 200 || response.type === 'opaque') return response;
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
          return response;
        });
      })
    );
    return;
  }

  /* Navegação SPA: Network-First com fallback */
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request) || await caches.match('/');
          return cached || new Response('Offline', { status: 503 });
        })
    );
    return;
  }

  event.respondWith(fetch(request).catch(() => caches.match(request)));
});

/* BACKGROUND SYNC */
self.addEventListener('sync', event => {
  if (event.tag === SYNC_TAG) {
    event.waitUntil(syncOfflineQueue());
  }
});

async function syncOfflineQueue() {
  const queue = await getOfflineQueue();
  for (const item of queue) {
    try {
      const { data } = item;
      await fetch(data.url, {
        method: data.method,
        headers: data.headers,
        body: data.method !== 'DELETE' ? data.body : undefined,
      });
      await removeFromOfflineQueue(item.key.split('/offline-queue/').pop());
    } catch { /* manter na fila */ }
  }
  const clients = await self.clients.matchAll();
  for (const client of clients) {
    client.postMessage({ type: 'SYNC_COMPLETE', timestamp: Date.now() });
  }
}

/* MENSAGENS */
self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
  if (event.data?.type === 'SYNC_NOW') syncOfflineQueue();
});

/* PUSH NOTIFICATIONS */
self.addEventListener('push', event => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json(); } catch { payload = { title: 'PDV', body: event.data.text() }; }
  event.waitUntil(
    self.registration.showNotification(payload.title || 'PDV', {
      body: payload.body || '',
      icon: '/icon-192.svg',
      badge: '/icon-192.svg',
      vibrate: [200, 100, 200],
      data: payload.data || {},
      actions: payload.actions || [],
    })
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/caixa';
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then(clients => {
      const existing = clients.find(c => c.url.includes(url));
      if (existing) return existing.focus();
      return self.clients.openWindow(url);
    })
  );
});
