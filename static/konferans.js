// Postacı HaSeHa - Çoklu Konferans ve Kişi Ekleme Modülü

function gorusmeyeKisiEkleAc() {
  const liste = document.getElementById("davet-kisi-listesi");
  if (!liste) return;
  liste.innerHTML = "";
  const mevcutKatilimcilar = new Set(
    Object.keys(peerMap || {}).map(k => k.toLowerCase())
  );
  if (aktifKul && aktifKul.kadi) {
    mevcutKatilimcilar.add(aktifKul.kadi.toLowerCase());
  }

  (tumVeri?.kisiler || []).forEach(k => {
    if (!k.kadi || mevcutKatilimcilar.has(k.kadi.toLowerCase())) return;
    const ad = k.gorunen_ad || k.ad || k.kadi;
    liste.innerHTML += `<div class="oge"><span>👤 ${ad}</span><button onclick="gorusmeyeKisiDavetEt('${k.kadi}')" style="width:auto; margin:0; padding:6px 12px; background:#128c7e; font-size:13px;">Ekle</button></div>`;
  });

  if (!liste.innerHTML) {
    liste.innerHTML = `<div style="padding:12px; color:#666; font-size:13px;">Eklenecek başka kişi bulunamadı.</div>`;
  }
  document.getElementById("modal-gorusme-davet")?.classList.remove("gizli");
}

function gorusmeyeKisiDavetEt(hedefKadi) {
  document.getElementById("modal-gorusme-davet")?.classList.add("gizli");
  if (!hedefKadi || !aktifKul) return;

  if (!aktifAramaId) {
    aktifAramaId = "cagri_" + Date.now();
  }
  const konferansOda = aktifOda || ("konf_" + aktifAramaId);
  if (!aktifOda) {
    aktifOda = konferansOda;
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ tip: "katil", oda_kodu: konferansOda }));
    const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
    ws.send(JSON.stringify({
      tip: "arama_istegi",
      cagri_id: aktifAramaId,
      oda_kodu: konferansOda,
      tur: aktifAramaTur || "goruntulu",
      arayan_kadi: aktifKul.kadi,
      arayan_etiket: etiket,
      hedef_kadi: hedefKadi
    }));
    alert("Davet gönderildi, kişi cevapladığında görüşmeye eklenecek.");
  } else {
    alert("Sunucu bağlantısı aktif değil, lütfen tekrar deneyin.");
  }
}

(function konferansCokluBaglantiDinle() {
  const _orjWebrtcSinyalGeldi = window.webrtcSinyalGeldi;
  if (typeof _orjWebrtcSinyalGeldi !== "function") return;

  window.webrtcSinyalGeldi = async function(m) {
    await _orjWebrtcSinyalGeldi.apply(this, arguments);
    if (!m || !aktifKul) return;

    if (m.tip === "arama_kabul" && m.kabul_eden_kadi) {
      const yeniKadi = m.kabul_eden_kadi;
      const digerKatilimcilar = Object.keys(peerMap || {}).filter(
        k => k.toLowerCase() !== yeniKadi.toLowerCase() && k.toLowerCase() !== aktifKul.kadi.toLowerCase()
      );
      if (digerKatilimcilar.length > 0 && ws && ws.readyState === WebSocket.OPEN) {
        const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
        ws.send(JSON.stringify({
          tip: "konferans_katilimci_listesi",
          cagri_id: aktifAramaId,
          oda_kodu: m.oda_kodu || aktifOda,
          gonderen_kadi: aktifKul.kadi,
          hedef_kadi: yeniKadi,
          katilimcilar: digerKatilimcilar,
          tur: aktifAramaTur || "goruntulu",
          etiket: etiket
        }));
      }
    } else if (m.tip === "konferans_katilimci_listesi" && Array.isArray(m.katilimcilar)) {
      if (m.hedef_kadi && m.hedef_kadi.toLowerCase() !== aktifKul.kadi.toLowerCase()) return;
      const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
      for (const digerKadi of m.katilimcilar) {
        if (!digerKadi || digerKadi.toLowerCase() === aktifKul.kadi.toLowerCase() || peerMap[digerKadi]) continue;
        try {
          const pc = peerOlustur(digerKadi, digerKadi);
          const teklif = await pc.createOffer();
          await pc.setLocalDescription(teklif);
          ws.send(JSON.stringify({
            tip: "webrtc_teklif",
            cagri_id: m.cagri_id || aktifAramaId,
            oda_kodu: m.oda_kodu || aktifOda,
            gonderen_kadi: aktifKul.kadi,
            gonderen_etiket: etiket,
            hedef_kadi: digerKadi,
            tur: m.tur || aktifAramaTur || "goruntulu",
            sdp: teklif
          }));
        } catch (e) {}
      }
    }
  };
})();
