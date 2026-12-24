// Smart Investment - AI Research Service Worker
// Handles screen-off & background Web Push profit sound notifications + notification clicks.

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Profit Booked — Smart Investment AI',
    body: 'Your trading bot just closed a trade in profit. Tap to view & share!',
    tradeId: '',
    pair: '',
    netPnlUsdt: 0,
    roiPct: 0,
    botLabel: 'AI Bot',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = { ...payload, ...parsed };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  // Strictly suppress non-profitable alerts if somehow dispatched
  if (typeof payload.netPnlUsdt === 'number' && payload.netPnlUsdt < 0) {
    return;
  }

  const notificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tradeId ? `smart-profit-${payload.tradeId}` : `smart-profit-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [220, 80, 220, 80, 360],
    data: {
      url: payload.url || '/',
      tradeId: payload.tradeId || '',
      pair: payload.pair || '',
      netPnlUsdt: payload.netPnlUsdt || 0,
      roiPct: payload.roiPct || 0,
      botLabel: payload.botLabel || 'AI Bot',
    },
  };

  event.waitUntil(
    (async () => {
      await self.registration.showNotification(payload.title, notificationOptions);
      // Also notify any open tabs so the foreground Web Audio celebratory chime plays immediately
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        client.postMessage({
          type: 'PROFIT_PUSH_RECEIVED',
          payload,
        });
      }
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/';

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'OPEN_PROFIT_FROM_PUSH',
            payload: data,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
