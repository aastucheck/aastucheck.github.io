/* AASTU Water Check — Service Worker (Offline Shell + Web Push) */
const CACHE_NAME = 'aastu-water-check-v3';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'AASTU Water Check',
    body: 'Is there shower water in your block today?',
    blockId: '',
    blockNum: '',
    actions: [
      { action: 'report_yes', title: 'Yes — water on' },
      { action: 'report_no', title: 'No — dry' }
    ]
  };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch (e) {}

  const baseParams = new URLSearchParams();
  if (data.blockNum) baseParams.set('block', String(data.blockNum));
  if (data.blockId) baseParams.set('blockId', String(data.blockId));
  const defaultUrl = baseParams.toString() ? `./?${baseParams.toString()}` : './';

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'aastu-evening-check',
      renotify: true,
      data: {
        url: defaultUrl,
        blockId: data.blockId || '',
        blockNum: data.blockNum || ''
      },
      actions: Array.isArray(data.actions) ? data.actions : []
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const notifData = event.notification.data || {};
  const blockNum = notifData.blockNum || '';
  const blockId = notifData.blockId || '';

  let targetUrl = notifData.url || './';
  if (event.action === 'report_yes' || event.action === 'report_no') {
    const params = new URLSearchParams();
    if (blockNum) params.set('block', String(blockNum));
    if (blockId) params.set('blockId', String(blockId));
    params.set('report', event.action === 'report_yes' ? 'yes' : 'no');
    params.set('confirm', '1');
    targetUrl = `./?${params.toString()}`;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});
