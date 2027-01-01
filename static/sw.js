self.addEventListener("push", (event) => {
  let veri = { baslik: "HaSeHa Mesaj", metin: "Yeni mesajiniz var.", oda_kodu: "", oda_adi: "", alici_kadi: "" };
  try {
    if (event.data) veri = event.data.json();
  } catch (e) {}

  if (veri.tip === "gelen_arama") {
    const aramaBildirim = self.registration.showNotification(veri.baslik || "📞 Gelen Arama", {
      body: veri.metin || "Cevaplamak icin dokunun",
      icon: "/static/ikon.png",
      badge: "/static/ikon.png",
      silent: false,
      renotify: true,
      requireInteraction: true,
      vibrate: [500, 200, 500, 200, 500],
      tag: "haseha-gelen-arama-" + (veri.cagri_id || Date.now()),
      actions: [
        { action: "cevapla", title: "✅ Cevapla" },
        { action: "reddet", title: "❌ Reddet" }
      ],
      data: veri
    });
    event.waitUntil(aramaBildirim);
    return;
  }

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

  const bildirimGoster = (async () => {
    const pencereler = await clients.matchAll({ type: "window", includeUncontrolled: true });
    const acikPencereVar = pencereler.some(p => p.visibilityState === "visible" || p.focused);
    const aktifOdaEslesiyor = _swAktifOda && veri.oda_kodu && String(_swAktifOda) === String(veri.oda_kodu);
    if (acikPencereVar && aktifOdaEslesiyor) {
      return;
    }
    return self.registration.showNotification(veri.baslik, {
      body: veri.metin,
      icon: "/static/ikon.png",
      badge: "/static/ikon.png",
      silent: false,
      renotify: true,
      tag: "haseha-yeni-mesaj-" + Date.now(),
      data: { oda_kodu: veri.oda_kodu, oda_adi: veri.oda_adi }
    });
  })();

  event.waitUntil(Promise.all([teslimBildir, bildirimGoster]));
});

let _swAktifOda = "";
self.addEventListener("message", (event) => {
  if (event && event.data && event.data.tip === "AKTIF_ODA_DURUM") {
    _swAktifOda = event.data.oda || "";
  }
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

    if (veri.tip === "gelen_arama") {
    const eylem = event.action || "";
    const aramaUrl = `/?cagri_id=${encodeURIComponent(veri.cagri_id || "")}&arayan_kadi=${encodeURIComponent(veri.arayan_kadi || "")}&arayan_etiket=${encodeURIComponent(veri.arayan_etiket || "")}&oda_kodu=${encodeURIComponent(veri.oda_kodu || "")}&tur=${encodeURIComponent(veri.tur || "goruntulu")}&eylem=${encodeURIComponent(eylem)}`;
    event.waitUntil(
      clients.matchAll({ type: "window", includeUncontrolled: true }).then((pencereListesi) => {
        for (const pencere of pencereListesi) {
          if ("focus" in pencere) {
            if (eylem !== "reddet") pencere.focus();
            pencere.postMessage({
              tip: "gelen_arama_bildirimi",
              eylem: eylem,
              cagri_id: veri.cagri_id,
              arayan_kadi: veri.arayan_kadi,
              arayan_etiket: veri.arayan_etiket,
              tur: veri.tur || "goruntulu",
              oda_kodu: veri.oda_kodu
            });
            return;
          }
        }
        if (eylem === "reddet") return;
        if (clients.openWindow) {
          return clients.openWindow(aramaUrl);
        }
      })
    );
    return;
  }

  const odaKodu = veri.oda_kodu || veri.oda || "";
  const odaAdi = veri.oda_adi || veri.gonderen_ad || veri.gonderen || "Sohbet";
  const hedefUrl = odaKodu ? `/?oda=${encodeURIComponent(odaKodu)}&ad=${encodeURIComponent(odaAdi)}#oda=${encodeURIComponent(odaKodu)}` : "/";
  event.waitUntil((async () => {
    if (odaKodu) {
      const c = await caches.open("haseha-hedef");
      await c.put("/hedef-oda", new Response(JSON.stringify({ oda_kodu: odaKodu, oda_adi: odaAdi, t: Date.now() })));
    }
    const pencereListesi = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const pencere of pencereListesi) {
      if ("focus" in pencere) {
        await pencere.focus();
        if (odaKodu) pencere.postMessage({ tip: "bildirim_tiklandi", oda_kodu: odaKodu, oda_adi: odaAdi });
        return;
      }
    }
    if (clients.openWindow) return clients.openWindow(hedefUrl);
})());
});
