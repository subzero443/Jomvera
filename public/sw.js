// Jomvera Service Worker for Mobile, iPad, and Desktop Push & Live Notifications

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Jomvera",
    body: "New live update on campus.",
    url: "/",
    icon: "/icons/jomvera-192.png?v=play-v2",
    badge: "/icons/jomvera-192.png?v=play-v2",
    tag: "jomvera-live",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "Jomvera", {
      body: payload.body,
      icon: payload.icon,
      badge: payload.badge,
      tag: payload.tag || "jomvera-live",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || msg.type !== "SHOW_NOTIFICATION" || !msg.payload) return;

  const p = msg.payload;
  event.waitUntil(
    self.registration.showNotification(p.title || "Jomvera", {
      body: p.body || "New activity on Jomvera",
      icon: p.icon || "/icons/jomvera-192.png?v=play-v2",
      badge: p.badge || "/icons/jomvera-192.png?v=play-v2",
      tag: p.tag || `jomvera-${Date.now()}`,
      data: { url: p.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientsList) => {
        for (const client of clientsList) {
          if ("focus" in client) {
            if ("navigate" in client && typeof client.navigate === "function") {
              void client.navigate(targetUrl);
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
