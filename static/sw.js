self.addEventListener("push", (event) => {
  let veri = { baslik: "HaSeHa Mesaj", metin: "Yeni mesajiniz var.", oda_kodu: "", oda_adi: "", alici_kadi: "" };
  try {
    if (event.data) veri = event.data.json();
  } catch (e) {}

  const teslimBildir = (veri.oda_kodu && veri.alici_kadi)
    ? fetch("/api/mesaj_durum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oda_kodu: veri.oda_kodu,
          kadi: veri.alici_kadi,
          durum: "iletildi"
        })
      }).catch(() => {})
    : Promise.resolve();

  const bildirimGoster = self.registration.showNotification(veri.baslik, {
    body: veri.metin,
    icon: "/static/ikon.png",
    badge: "/static/ikon.png",
    silent: false,
    renotify: true,
    tag: "haseha-yeni-mesaj-" + Date.now(),
    data: { oda_kodu: veri.oda_kodu, oda_adi: veri.oda_adi }
  });

  event.waitUntil(Promise.all([teslimBildir, bildirimGoster]));
});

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
