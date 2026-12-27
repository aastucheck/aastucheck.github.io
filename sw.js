/* AASTU Water Check — Service Worker (Offline Shell + Web Push) */
const CACHE_NAME = 'aastu-app-v6';
const EXAM_CACHE = 'aastu-exams';
const SHELL = ['./index.html', './manifest.webmanifest', './icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== EXAM_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Saved copy first. The page is then re-checked: unchanged files cost only a tiny "304" reply.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const isExam = url.pathname.endsWith('.pdf');
  const isPage = !isExam && req.mode === 'navigate';
  if (isExam) { e.respondWith(caches.match(req).then((hit) => hit || fetch(req))); return; }
  const key = isPage ? './index.html' : req;
  e.respondWith(caches.open(isExam ? EXAM_CACHE : CACHE_NAME).then(async (cache) => {
    const cached = await cache.match(key);
    if (cached && !isPage) return cached;
    const update = fetch(isPage ? './index.html' : req, { cache: 'no-cache' }).then(async (res) => {
      if (res.status === 200) await cache.put(key, res.clone());
      return res;
    });
    if (!cached) return update;
    e.waitUntil(update.catch(() => {}));
    return cached;
  }));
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
