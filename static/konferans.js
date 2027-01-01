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
    _konferansKontrolleriGuncelle();
    return;
  }

  if (eylem === "kamera") {
    if (_konferansKisiYoneticiMi(hedefKadi)) return;
    const yeniDurum = !window._yerelGizlenenler[key];
    window._yerelGizlenenler[key] = yeniDurum;
    const vid = document.getElementById(`vid-${hedefKadi}`);
    if (vid) vid.style.opacity = yeniDurum ? "0" : "1";
    _konferansKontrolleriGuncelle();
    return;
  }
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
        if (m.eylem === "cikar" && typeof gorusmeyiBitir === "function") {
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
