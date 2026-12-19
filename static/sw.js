self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const veri = event.notification.data || {};
  const hedefUrl = veri.oda_kodu ? `/?oda=${encodeURIComponent(veri.oda_kodu)}&ad=${encodeURIComponent(veri.oda_adi || "Sohbet")}` : "/";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((pencereListesi) => {
      for (const pencere of pencereListesi) {
        if ("focus" in pencere) {
          pencere.focus();
          if (veri.oda_kodu) {
            pencere.postMessage({ tip: "bildirim_tiklandi", oda_kodu: veri.oda_kodu, oda_adi: veri.oda_adi || "Sohbet" });
          }
          return;
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(hedefUrl);
      }
    })
  );
});
