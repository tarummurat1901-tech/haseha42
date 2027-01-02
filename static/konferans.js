// Postacı HaSeHa - Tam Katılımlı Konferans, Yerel Kontrol ve Yönetici Devir Modülü

window._konferansYonetici = "";
window._katilimSirasi = [];
window._katilimciEtiketleri = {};
window._yerelSusturulanlar = {};
window._yerelGizlenenler = {};
window._konferansKesifTimer = null;

function _konferansYoneticiMi() {
  return Boolean(aktifKul && window._konferansYonetici && window._konferansYonetici.toLowerCase() === aktifKul.kadi.toLowerCase());
}

function _konferansKisiYoneticiMi(kadi) {
  return Boolean(kadi && window._konferansYonetici && window._konferansYonetici.toLowerCase() === kadi.toLowerCase());
}

function _konferansSirayaEkle(kadi, etiket) {
  if (!kadi) return;
  const temiz = kadi.trim();
  if (etiket) window._katilimciEtiketleri[temiz.toLowerCase()] = etiket;
  if (!window._katilimSirasi.some(x => x.toLowerCase() === temiz.toLowerCase())) {
    window._katilimSirasi.push(temiz);
  }
}

function _konferansSiradanCikar(kadi) {
  if (!kadi) return;
  const hedef = kadi.toLowerCase();
  window._katilimSirasi = window._katilimSirasi.filter(x => x.toLowerCase() !== hedef);
  if (window._konferansYonetici && window._konferansYonetici.toLowerCase() === hedef) {
    window._konferansYonetici = window._katilimSirasi[0] || "";
    if (_konferansYoneticiMi()) {
      alert("👑 Konferans yöneticisi ayrıldı. Yönetici yetkisi size devredildi.");
    }
  }
  _konferansKontrolleriGuncelle();
}

function _konferansKontrolleriGuncelle() {
  const yoneticiMi = _konferansYoneticiMi();
  const baslik = document.getElementById("gorusme-baslik");
  if (baslik && (window._katilimSirasi.length > 1 || Object.keys(peerMap || {}).length > 1)) {
    const temel = (aktifAramaTur === "goruntulu") ? "📹 Konferans Görüşme" : "📞 Sesli Konferans";
    baslik.innerText = yoneticiMi ? `${temel} (👑 Yönetici)` : temel;
  }

  Object.keys(peerMap || {}).forEach(kadi => {
    const kart = document.getElementById(`vid-kutu-${kadi}`) || document.getElementById(`ses-kutu-${kadi}`);
    if (!kart) return;
    const hedefYoneticiMi = _konferansKisiYoneticiMi(kadi);
    let panel = kart.querySelector(".konf-yonetici-panel");

    if (hedefYoneticiMi && !yoneticiMi) {
      if (panel) panel.remove();
      return;
    }

    const sesKapali = Boolean(window._yerelSusturulanlar[kadi.toLowerCase()]);
    const goruntuKapali = Boolean(window._yerelGizlenenler[kadi.toLowerCase()]);

    if (!panel) {
      panel = document.createElement("div");
      panel.className = "konf-yonetici-panel";
      panel.style.cssText = "position:absolute; top:8px; right:8px; display:flex; gap:6px; z-index:9999; background:rgba(0,0,0,0.78); padding:5px 8px; border-radius:10px; pointer-events:auto; touch-action:manipulation;";
      kart.style.position = "relative";
      kart.appendChild(panel);
    }

    const cikarBtn = yoneticiMi
      ? `<button type="button" data-kadi="${kadi}" data-eylem="cikar" title="Görüşmeden Çıkar" style="width:auto;margin:0;padding:6px 10px;font-size:14px;background:#c62828;color:#fff;border:none;border-radius:6px;cursor:pointer;touch-action:manipulation;">❌</button>`
      : "";

    panel.innerHTML = `
      <button type="button" data-kadi="${kadi}" data-eylem="ses" title="Sesini Kapat/Aç" style="width:auto;margin:0;padding:6px 10px;font-size:14px;background:${sesKapali ? "#c62828" : "#37474f"};color:#fff;border:none;border-radius:6px;cursor:pointer;touch-action:manipulation;">${sesKapali ? "🔇" : "🔊"}</button>
      <button type="button" data-kadi="${kadi}" data-eylem="kamera" title="Görüntüsünü Kapat/Aç" style="width:auto;margin:0;padding:6px 10px;font-size:14px;background:${goruntuKapali ? "#c62828" : "#37474f"};color:#fff;border:none;border-radius:6px;cursor:pointer;touch-action:manipulation;">${goruntuKapali ? "🚫" : "📷"}</button>
      ${cikarBtn}
    `;
  });
}

let _sonKonfPanelDokunma = 0;
function _konfPanelTetikle(e) {
  const btn = e.target.closest(".konf-yonetici-panel button");
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const simdi = Date.now();
  if (simdi - _sonKonfPanelDokunma < 350) return;
  _sonKonfPanelDokunma = simdi;
  const hedefKadi = btn.getAttribute("data-kadi");
  const eylem = btn.getAttribute("data-eylem");
  if (hedefKadi && eylem) {
    konferansYoneticiIslem(hedefKadi, eylem);
  }
}
document.addEventListener("touchend", _konfPanelTetikle, { capture: true, passive: false });
document.addEventListener("click", _konfPanelTetikle, true);

function konferansYoneticiIslem(hedefKadi, eylem) {
  if (!hedefKadi) return;
  const key = hedefKadi.toLowerCase();

  if (eylem === "ses") {
    if (_konferansKisiYoneticiMi(hedefKadi)) return;
    const yeniDurum = !window._yerelSusturulanlar[key];
    window._yerelSusturulanlar[key] = yeniDurum;
    const vid = document.getElementById(`vid-${hedefKadi}`);
    const aud = document.getElementById(`aud-${hedefKadi}`);
    if (vid) vid.muted = yeniDurum;
    if (aud) aud.muted = yeniDurum;
    if (_konferansYoneticiMi() && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        tip: "konferans_yonetici_komut",
        cagri_id: aktifAramaId || "",
        oda_kodu: aktifOda || "",
        gonderen_kadi: aktifKul.kadi,
        hedef_kadi: hedefKadi,
        eylem: "ses",
        durum: yeniDurum
      }));
    }
    _konferansKontrolleriGuncelle();
    return;
  }

  if (eylem === "kamera") {
    if (_konferansKisiYoneticiMi(hedefKadi)) return;
    const yeniDurum = !window._yerelGizlenenler[key];
    window._yerelGizlenenler[key] = yeniDurum;
    const vid = document.getElementById(`vid-${hedefKadi}`);
    if (vid) vid.style.opacity = yeniDurum ? "0" : "1";
    if (_konferansYoneticiMi() && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        tip: "konferans_yonetici_komut",
        cagri_id: aktifAramaId || "",
        oda_kodu: aktifOda || "",
        gonderen_kadi: aktifKul.kadi,
        hedef_kadi: hedefKadi,
        eylem: "kamera",
        durum: yeniDurum
      }));
    }
    _konferansKontrolleriGuncelle();
    return;
  }

  if (eylem === "cikar" && _konferansYoneticiMi()) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        tip: "konferans_yonetici_komut",
        cagri_id: aktifAramaId || "",
        oda_kodu: aktifOda || "",
        gonderen_kadi: aktifKul.kadi,
        hedef_kadi: hedefKadi,
        eylem: "cikar"
      }));
    }
    if (peerMap[hedefKadi]) {
      try { peerMap[hedefKadi].close(); } catch (e) {}
      delete peerMap[hedefKadi];
    }
    document.getElementById(`vid-kutu-${hedefKadi}`)?.remove();
    document.getElementById(`ses-kutu-${hedefKadi}`)?.remove();
    _konferansSiradanCikar(hedefKadi);
  }
}

function _konferansOrtakOdayaGec(hedefOda) {
  if (!hedefOda) return;
  aktifOda = hedefOda;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ tip: "katil", oda_kodu: hedefOda }));
  }
}

function _konferansKesifBaslat() {
  if (window._konferansKesifTimer) clearInterval(window._konferansKesifTimer);
  const yayinYap = () => {
    if (!aktifKul || !aktifOda || !ws || ws.readyState !== WebSocket.OPEN) return;
    if (document.getElementById("modal-aktif-gorusme")?.classList.contains("gizli")) {
      clearInterval(window._konferansKesifTimer);
      window._konferansKesifTimer = null;
      return;
    }
    const benimEtiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
    _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
    ws.send(JSON.stringify({
      tip: "konferans_durum_yayin",
      cagri_id: aktifAramaId || "",
      oda_kodu: aktifOda,
      gonderen_kadi: aktifKul.kadi,
      gonderen_etiket: benimEtiket,
      yonetici: window._konferansYonetici || aktifKul.kadi,
      katilim_sirasi: window._katilimSirasi,
      etiketler: window._katilimciEtiketleri,
      tur: aktifAramaTur || "goruntulu"
    }));
    _konferansKontrolleriGuncelle();
  };
  yayinYap();
  window._konferansKesifTimer = setInterval(yayinYap, 3000);
}

function gorusmeyeKisiEkleAc() {
  const liste = document.getElementById("davet-kisi-listesi");
  const modal = document.getElementById("modal-gorusme-davet");
  if (!liste || !modal) return;
  liste.innerHTML = "";
  const mevcutKatilimcilar = new Set(Object.keys(peerMap || {}).map(k => k.toLowerCase()));
  if (aktifKul && aktifKul.kadi) mevcutKatilimcilar.add(aktifKul.kadi.toLowerCase());

  const kisiler = (typeof tumVeri !== "undefined" && tumVeri && Array.isArray(tumVeri.kisiler)) ? tumVeri.kisiler : [];
  kisiler.forEach(k => {
    if (!k.kadi || mevcutKatilimcilar.has(k.kadi.toLowerCase())) return;
    const ad = k.gorunen_ad || k.ad || k.kadi;
    liste.innerHTML += `<div class="oge" style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;"><span>👤 ${ad}</span><button type="button" onclick="gorusmeyeKisiDavetEt('${k.kadi}')" style="width:auto;margin:0;padding:6px 14px;background:#128c7e;color:#fff;border:none;border-radius:6px;font-size:13px;cursor:pointer;">Ekle</button></div>`;
  });

  if (!liste.innerHTML) {
    liste.innerHTML = `<div style="padding:12px; color:#666; font-size:13px;">Eklenecek başka kişi bulunamadı.</div>`;
  }
  modal.style.zIndex = "999999";
  modal.classList.remove("gizli");
}

function gorusmeyeKisiDavetEt(hedefKadi) {
  document.getElementById("modal-gorusme-davet")?.classList.add("gizli");
  if (!hedefKadi || !aktifKul) return;

  if (!aktifAramaId) aktifAramaId = "cagri_" + Date.now();
  const konferansOda = (aktifOda && aktifOda.startsWith("konf_")) ? aktifOda : ("konf_" + aktifAramaId);
  const eskiOda = aktifOda;

  const benimEtiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  if (!window._konferansYonetici) {
    window._konferansYonetici = aktifKul.kadi;
    _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
    Object.keys(peerMap || {}).forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    if (eskiOda && eskiOda !== konferansOda) {
      ws.send(JSON.stringify({
        tip: "konferans_oda_gecis",
        cagri_id: aktifAramaId,
        oda_kodu: eskiOda,
        yeni_oda: konferansOda,
        yonetici: window._konferansYonetici,
        katilim_sirasi: window._katilimSirasi,
        etiketler: window._katilimciEtiketleri
      }));
    }
    _konferansOrtakOdayaGec(konferansOda);
    _konferansKesifBaslat();

    ws.send(JSON.stringify({
      tip: "arama_istegi",
      cagri_id: aktifAramaId,
      oda_kodu: konferansOda,
      tur: aktifAramaTur || "goruntulu",
      arayan_kadi: aktifKul.kadi,
      arayan_etiket: benimEtiket,
      hedef_kadi: hedefKadi
    }));
    alert("Davet gönderildi, kişi cevapladığında görüşmeye eklenecek.");
  } else {
    alert("Sunucu bağlantısı aktif değil, lütfen tekrar deneyin.");
  }
}

setInterval(() => {
  const modal = document.getElementById("modal-aktif-gorusme");
  if (!modal || modal.classList.contains("gizli") || typeof aktifKul === "undefined" || !aktifKul) return;

  const peers = Object.keys(peerMap || {});
  if (peers.length > 0) {
    const benimEtiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
    _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
    peers.forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
    if (!window._konferansYonetici) {
      window._konferansYonetici = window._katilimSirasi[0] || aktifKul.kadi;
    }
    _konferansKontrolleriGuncelle();
  }
}, 1000);
  
(function konferansCokluBaglantiDinle() {
  const _orjWebrtcSinyalGeldi = window.webrtcSinyalGeldi;
  if (typeof _orjWebrtcSinyalGeldi !== "function") return;

  window.webrtcSinyalGeldi = async function(m) {
    if (!m || !aktifKul) return;

    if (m.tip === "arama_istegi" && m.arayan_kadi && !window._konferansYonetici) {
      window._konferansYonetici = m.arayan_kadi;
      _konferansSirayaEkle(m.arayan_kadi, m.arayan_etiket || m.arayan_kadi);
    }

    if (m.tip === "konferans_oda_gecis" && m.yeni_oda) {
      if (m.yonetici) window._konferansYonetici = m.yonetici;
      if (m.etiketler) Object.assign(window._katilimciEtiketleri, m.etiketler);
      if (Array.isArray(m.katilim_sirasi)) m.katilim_sirasi.forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
      _konferansOrtakOdayaGec(m.yeni_oda);
      _konferansKesifBaslat();
      return;
    }

    if (m.tip === "konferans_yonetici_devir") {
      if (m.ayrilan_kadi) _konferansSiradanCikar(m.ayrilan_kadi);
      if (m.yeni_yonetici) {
        window._konferansYonetici = m.yeni_yonetici;
        if (_konferansYoneticiMi()) {
          alert("👑 Konferans yöneticisi ayrıldı. Yönetici yetkisi size devredildi.");
        }
      }
      _konferansKontrolleriGuncelle();
      return;
    }

    if (m.tip === "konferans_yonetici_komut") {
      if (m.hedef_kadi && m.hedef_kadi.toLowerCase() === aktifKul.kadi.toLowerCase()) {
        if (m.eylem === "ses" && typeof yerelAkis !== "undefined" && yerelAkis) {
          const kapali = Boolean(m.durum);
          yerelAkis.getAudioTracks().forEach(t => { t.enabled = !kapali; });
          const mikBtn = document.getElementById("btn-mikrofon");
          if (mikBtn) {
            mikBtn.style.background = kapali ? "#c62828" : "#37474f";
            mikBtn.innerText = kapali ? "🔇" : "🎤";
          }
        } else if (m.eylem === "kamera" && typeof yerelAkis !== "undefined" && yerelAkis) {
          const kapali = Boolean(m.durum);
          yerelAkis.getVideoTracks().forEach(t => { t.enabled = !kapali; });
          const kamBtn = document.getElementById("btn-kamera");
          if (kamBtn) {
            kamBtn.style.background = kapali ? "#c62828" : "#37474f";
            kamBtn.innerText = kapali ? "🚫" : "📷";
          }
        } else if (m.eylem === "cikar" && typeof gorusmeyiBitir === "function") {
          alert("Konferans yöneticisi sizi görüşmeden çıkardı.");
          gorusmeyiBitir(true);
        }
      }
      return;
    }

    await _orjWebrtcSinyalGeldi.apply(this, arguments);

    const benimEtiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;

    if (m.tip === "arama_kabul" && m.kabul_eden_kadi) {
      const yeniKadi = m.kabul_eden_kadi;
      if (!window._konferansYonetici) window._konferansYonetici = aktifKul.kadi;
      _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
      _konferansSirayaEkle(yeniKadi, m.kabul_eden_etiket || yeniKadi);
      if (m.oda_kodu && m.oda_kodu.startsWith("konf_")) {
        _konferansOrtakOdayaGec(m.oda_kodu);
      }
      _konferansKesifBaslat();
    } else if (m.tip === "konferans_durum_yayin" && Array.isArray(m.katilim_sirasi)) {
      if (m.oda_kodu && m.oda_kodu.startsWith("konf_") && aktifOda !== m.oda_kodu) {
        _konferansOrtakOdayaGec(m.oda_kodu);
      }
      if (!window._konferansYonetici && m.yonetici) window._konferansYonetici = m.yonetici;
      if (m.etiketler) Object.assign(window._katilimciEtiketleri, m.etiketler);
      if (m.gonderen_kadi) _konferansSirayaEkle(m.gonderen_kadi, m.gonderen_etiket || m.gonderen_kadi);
      m.katilim_sirasi.forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
      _konferansSirayaEkle(aktifKul.kadi, benimEtiket);

      for (const digerKadi of window._katilimSirasi) {
        if (!digerKadi || digerKadi.toLowerCase() === aktifKul.kadi.toLowerCase()) continue;
        const mevcutPc = peerMap[digerKadi];
        if (mevcutPc && mevcutPc.connectionState !== "failed" && mevcutPc.connectionState !== "closed") continue;
        if (aktifKul.kadi.toLowerCase() < digerKadi.toLowerCase()) {
          try {
            const pc = peerOlustur(digerKadi, window._katilimciEtiketleri[digerKadi.toLowerCase()] || digerKadi);
            const teklif = await pc.createOffer();
            await pc.setLocalDescription(teklif);
            ws.send(JSON.stringify({
              tip: "webrtc_teklif",
              cagri_id: m.cagri_id || aktifAramaId,
              oda_kodu: aktifOda,
              gonderen_kadi: aktifKul.kadi,
              gonderen_etiket: benimEtiket,
              hedef_kadi: digerKadi,
              tur: m.tur || aktifAramaTur || "goruntulu",
              sdp: teklif
            }));
          } catch (e) {}
        }
      }
      _konferansKontrolleriGuncelle();
    } else if (m.tip === "webrtc_teklif" || m.tip === "webrtc_cevap") {
      if (m.gonderen_kadi) _konferansSirayaEkle(m.gonderen_kadi, m.gonderen_etiket || m.gonderen_kadi);
      _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
      if (aktifOda && aktifOda.startsWith("konf_") && !window._konferansKesifTimer) {
        _konferansKesifBaslat();
      }
      setTimeout(_konferansKontrolleriGuncelle, 400);
    } else if (m.tip === "arama_bitti" && m.gonderen_kadi) {
      _konferansSiradanCikar(m.gonderen_kadi);
    }
  };
})();
