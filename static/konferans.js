// Postacı HaSeHa - Tam Katılımlı Konferans ve Yönetici Kontrol Modülü

window._konferansYonetici = "";
window._katilimSirasi = [];
window._katilimciEtiketleri = {};

function _konferansYoneticiMi() {
  return Boolean(aktifKul && window._konferansYonetici && window._konferansYonetici.toLowerCase() === aktifKul.kadi.toLowerCase());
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
  if (baslik && window._katilimSirasi.length > 1) {
    const temel = (aktifAramaTur === "goruntulu") ? "📹 Konferans Görüşme" : "📞 Sesli Konferans";
    baslik.innerText = yoneticiMi ? `${temel} (👑 Yönetici)` : temel;
  }

  Object.keys(peerMap || {}).forEach(kadi => {
    const kart = document.getElementById(`vid-kutu-${kadi}`) || document.getElementById(`ses-kutu-${kadi}`);
    if (!kart) return;
    let panel = kart.querySelector(".konf-yonetici-panel");
    if (!yoneticiMi) {
      if (panel) panel.remove();
      return;
    }
    if (!panel) {
      panel = document.createElement("div");
      panel.className = "konf-yonetici-panel";
      panel.style.cssText = "position:absolute; top:6px; right:6px; display:flex; gap:4px; z-index:20; background:rgba(0,0,0,0.65); padding:3px 6px; border-radius:8px;";
      panel.innerHTML = `
        <button type="button" onclick="event.stopPropagation(); konferansYoneticiIslem('${kadi}','ses')" title="Mikrofonu Kapat/Aç" style="width:auto;margin:0;padding:3px 6px;font-size:12px;background:#37474f;color:#fff;border:none;border-radius:6px;cursor:pointer;">🔇</button>
        <button type="button" onclick="event.stopPropagation(); konferansYoneticiIslem('${kadi}','kamera')" title="Kamerayı Kapat/Aç" style="width:auto;margin:0;padding:3px 6px;font-size:12px;background:#37474f;color:#fff;border:none;border-radius:6px;cursor:pointer;">📷</button>
        <button type="button" onclick="event.stopPropagation(); konferansYoneticiIslem('${kadi}','cikar')" title="Görüşmeden Çıkar" style="width:auto;margin:0;padding:3px 6px;font-size:12px;background:#c62828;color:#fff;border:none;border-radius:6px;cursor:pointer;">❌</button>
      `;
      kart.style.position = "relative";
      kart.appendChild(panel);
    }
  });
}

function konferansYoneticiIslem(hedefKadi, eylem) {
  if (!_konferansYoneticiMi() || !ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({
    tip: "konferans_yonetici_komut",
    cagri_id: aktifAramaId || "",
    oda_kodu: aktifOda || "",
    gonderen_kadi: aktifKul.kadi,
    hedef_kadi: hedefKadi,
    eylem: eylem
  }));
}

function gorusmeyeKisiEkleAc() {
  const liste = document.getElementById("davet-kisi-listesi");
  if (!liste) return;
  liste.innerHTML = "";
  const mevcutKatilimcilar = new Set(Object.keys(peerMap || {}).map(k => k.toLowerCase()));
  if (aktifKul && aktifKul.kadi) mevcutKatilimcilar.add(aktifKul.kadi.toLowerCase());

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

  if (!aktifAramaId) aktifAramaId = "cagri_" + Date.now();
  const konferansOda = aktifOda || ("konf_" + aktifAramaId);
  if (!aktifOda) aktifOda = konferansOda;

  const benimEtiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  if (!window._konferansYonetici) {
    window._konferansYonetici = aktifKul.kadi;
    _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
    Object.keys(peerMap || {}).forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
  }

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ tip: "katil", oda_kodu: konferansOda }));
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

(function konferansCokluBaglantiDinle() {
  const _orjWebrtcSinyalGeldi = window.webrtcSinyalGeldi;
  if (typeof _orjWebrtcSinyalGeldi !== "function") return;

  window.webrtcSinyalGeldi = async function(m) {
    if (!m || !aktifKul) return;

    if (m.tip === "arama_istegi" && m.arayan_kadi && !window._konferansYonetici) {
      window._konferansYonetici = m.arayan_kadi;
      _konferansSirayaEkle(m.arayan_kadi, m.arayan_etiket || m.arayan_kadi);
    }

    if (m.tip === "konferans_yonetici_komut") {
      if (m.hedef_kadi && m.hedef_kadi.toLowerCase() === aktifKul.kadi.toLowerCase()) {
        if (m.eylem === "ses" && typeof mikrofonAcKapat === "function") mikrofonAcKapat();
        else if (m.eylem === "kamera" && typeof kameraAcKapat === "function") kameraAcKapat();
        else if (m.eylem === "cikar" && typeof gorusmeyiBitir === "function") {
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

      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({
          tip: "konferans_durum_yayin",
          cagri_id: aktifAramaId,
          oda_kodu: m.oda_kodu || aktifOda,
          gonderen_kadi: aktifKul.kadi,
          yonetici: window._konferansYonetici,
          katilim_sirasi: window._katilimSirasi,
          etiketler: window._katilimciEtiketleri,
          tur: aktifAramaTur || "goruntulu"
        }));
      }
      setTimeout(_konferansKontrolleriGuncelle, 500);
    } else if (m.tip === "konferans_durum_yayin" && Array.isArray(m.katilim_sirasi)) {
      if (m.yonetici) window._konferansYonetici = m.yonetici;
      if (m.etiketler) Object.assign(window._katilimciEtiketleri, m.etiketler);
      m.katilim_sirasi.forEach(k => _konferansSirayaEkle(k, window._katilimciEtiketleri[k.toLowerCase()] || k));
      _konferansSirayaEkle(aktifKul.kadi, benimEtiket);

      for (const digerKadi of window._katilimSirasi) {
        if (digerKadi.toLowerCase() === aktifKul.kadi.toLowerCase()) continue;
        if (peerMap[digerKadi]) continue;
        if (aktifKul.kadi.toLowerCase() < digerKadi.toLowerCase()) {
          try {
            const pc = peerOlustur(digerKadi, window._katilimciEtiketleri[digerKadi.toLowerCase()] || digerKadi);
            const teklif = await pc.createOffer();
            await pc.setLocalDescription(teklif);
            ws.send(JSON.stringify({
              tip: "webrtc_teklif",
              cagri_id: m.cagri_id || aktifAramaId,
              oda_kodu: m.oda_kodu || aktifOda,
              gonderen_kadi: aktifKul.kadi,
              gonderen_etiket: benimEtiket,
              hedef_kadi: digerKadi,
              tur: m.tur || aktifAramaTur || "goruntulu",
              sdp: teklif
            }));
          } catch (e) {}
        }
      }
      setTimeout(_konferansKontrolleriGuncelle, 500);
    } else if (m.tip === "webrtc_teklif" || m.tip === "webrtc_cevap") {
      if (m.gonderen_kadi) _konferansSirayaEkle(m.gonderen_kadi, m.gonderen_etiket || m.gonderen_kadi);
      _konferansSirayaEkle(aktifKul.kadi, benimEtiket);
      setTimeout(_konferansKontrolleriGuncelle, 500);
    } else if (m.tip === "arama_bitti" && m.gonderen_kadi) {
      _konferansSiradanCikar(m.gonderen_kadi);
    }
  };
})();
