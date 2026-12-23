// Shows notifications when the website is closed. It caches nothing.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch { /* an empty push still has to show something */ }
  e.waitUntil(self.registration.showNotification(m.title || 'Showtimes', {body: m.body || '', icon: 'logo.png', badge: 'logo.png', tag: m.tag, data: m.url || 'app.html'}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data, self.registration.scope).href;
  // a cinema's booking page opens on its own; our pages reuse the open tab
  if (!url.startsWith(self.registration.scope)) { if (url.startsWith('https://')) e.waitUntil(clients.openWindow(url)); return; }
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(open => {
    const tab = open.find(c => c.url.startsWith(self.registration.scope + 'app.html'));
    return tab ? tab.navigate(url).then(t => t?.focus()).catch(() => clients.openWindow(url)) : clients.openWindow(url);
  }));
});
