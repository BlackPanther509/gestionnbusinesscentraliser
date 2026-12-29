/* Service worker Tenacity : notifications push (iPhone en app installée, Android, ordinateur). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = { title: "Tenacity", body: "", href: "/" };
  try { d = { ...d, ...event.data.json() }; } catch { if (event.data) d.body = event.data.text(); }
  // chaque prospect = sa propre notification (elles s'empilent comme sur Airtable) + pastille sur l'icône
  event.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, icon: "/icon-192.png", badge: "/icon-192.png", tag: d.tag, renotify: true, timestamp: Date.now(), data: { href: d.href || "/" },
  }).then(() => self.registration.getNotifications()).then((n) => self.navigator.setAppBadge?.(n.length)).catch(() => {}));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  self.registration.getNotifications().then((n) => (n.length ? self.navigator.setAppBadge?.(n.length) : self.navigator.clearAppBadge?.())).catch(() => {});
  const url = new URL(event.notification.data?.href || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) { if ("focus" in w) { await w.focus(); if ("navigate" in w) await w.navigate(url); return; } }
    await self.clients.openWindow(url);
  })());
});
