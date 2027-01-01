const AYAR_ANAHTAR = "haseha_ayarlar_v1";

function ayarlariGetir() {
  try {
    const k = JSON.parse(localStorage.getItem(AYAR_ANAHTAR) || "{}");
    return {
      bildirimSesi: k.bildirimSesi || "varsayilan",
      ozelSesData: k.ozelSesData || "",
      ozelSesAd: k.ozelSesAd || "",
      engellenenler: Array.isArray(k.engellenenler) ? k.engellenenler : [],
      sessizeAlinanlar: Array.isArray(k.sessizeAlinanlar) ? k.sessizeAlinanlar : []
    };
  } catch (e) {
    return { bildirimSesi: "varsayilan", ozelSesData: "", ozelSesAd: "", engellenenler: [], sessizeAlinanlar: [] };
  }
}

function ayarlariKaydet(yeni) {
  localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(yeni));
}
window._ayarKoruma = false;

function ayarModalKapat(zorla = false) {
  if (window._ayarKoruma && !zorla) return;
  if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
  document.getElementById("modal-ayar")?.classList.add("gizli");
}

function ayarModalPencereAc() {
  const modal = document.getElementById("modal-ayar");
  if (!modal) return;
  document.body.appendChild(modal);
  modal.style.zIndex = "99999";
  modal.classList.remove("gizli");
  history.pushState({ ayarAna: true }, "");
  ayarAltEkranAc("ana");
}

window.ayarModalAc = ayarModalPencereAc;
Object.defineProperty(window, "odaModalAc", {
  configurable: false,
  writable: false,
  value: function() {
    const eski = document.getElementById("haseha-yeni-oda-modal");
    if (eski) eski.remove();
    const k = document.createElement("div");
    k.id = "haseha-yeni-oda-modal";
    k.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center;z-index:2147483647;padding:16px;";
    k.innerHTML = `<div style="background:#fff;width:100%;max-width:340px;border-radius:16px;padding:18px;box-shadow:0 10px 30px rgba(0,0,0,0.3);">
      <div style="font-weight:bold;font-size:17px;margin-bottom:12px;color:#111;">👥 Yeni Grup / Gizli Oda</div>
      <input id="hyo-ad" type="text" placeholder="Grup / Oda Adı" style="width:100%;box-sizing:border-box;padding:11px 14px;border:1px solid #ddd;border-radius:20px;margin-bottom:10px;font-size:14px;">
      <input id="hyo-sifre" type="password" placeholder="Gizli Sohbet Parolası (Boş = Normal Grup)" style="width:100%;box-sizing:border-box;padding:11px 14px;border:1px solid #ddd;border-radius:20px;margin-bottom:14px;font-size:14px;">
      <div style="display:flex;gap:10px;">
        <button id="hyo-olustur" style="flex:1;background:#075e54;color:#fff;border:none;padding:10px;border-radius:20px;font-weight:bold;cursor:pointer;">Oluştur</button>
        <button id="hyo-iptal" style="flex:1;background:#eee;color:#111;border:none;padding:10px;border-radius:20px;font-weight:bold;cursor:pointer;">İptal</button>
      </div>
    </div>`;
    document.body.appendChild(k);
    k.querySelector("#hyo-iptal").onclick = () => k.remove();
    k.onclick = (e) => { if (e.target === k) k.remove(); };
    k.querySelector("#hyo-olustur").onclick = async () => {
      const adi = k.querySelector("#hyo-ad").value.trim();
      const sifre = k.querySelector("#hyo-sifre").value.trim();
      if (!adi) { alert("Grup veya oda adı yazın."); return; }
      const r = await fetch("/api/oda_olustur", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ oda_adi: adi, gizli_sifre: sifre }) });
      const d = await r.json();
      if (d.ok) { k.remove(); if (typeof veriYukle === "function") veriYukle(); if (typeof odayaGir === "function") odayaGir(d.oda_kodu, d.oda_adi); }
      else alert(d.mesaj || "Oda oluşturulamadı.");
    };
  }
});

window._ayarAltAcik = false;
window.addEventListener("popstate", (e) => {
  const modal = document.getElementById("modal-ayar");
  if (window._ayarAltAcik && modal) {
    e.stopImmediatePropagation();
    e.preventDefault();
    window._ayarAltAcik = false;
    window._ayarKoruma = true;
    if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
    document.body.appendChild(modal);
    modal.style.zIndex = "99999";
    modal.classList.remove("gizli");
    ayarAltEkranAc("ana");
    setTimeout(() => {
      window._ayarKoruma = false;
      modal.classList.remove("gizli");
    }, 250);
  }
}, true);


function ayarAltEkranAc(ekran) {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!icerik) return;
  if (ekran === "ana") {
    window._ayarAltAcik = false;
    if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
        icerik.innerHTML = `<div style="font-weight:bold; font-size:16px; margin-bottom:12px;">⚙️ Ayarlar</div>
      <div class="ayar-satir" onclick="ayarAltSayfaGecis('iletisim')"><span>📋 <b>İletişim bilgileri</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="ayarAltSayfaGecis('bildirim')"><span>🔔 <b>Bildirim ayarı</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="ayarAltSayfaGecis('engellenenler')"><span>🚫 <b>Engellenenler</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="ayarAltSayfaGecis('ios')"><span>🍎 <b>iPhone Kurulumu</b></span><span>›</span></div>
      <button class="ikincil" style="margin-top:12px;" onclick="ayarModalKapat()">Kapat</button>`;
  }
}

function ayarAltSayfaGecis(alt) {
  window._ayarAltAcik = true;
  history.pushState({ ayarAlt: alt }, "");
  if (alt === "iletisim") iletisimBilgileriPencereAc();
  else if (alt === "bildirim") bildirimAyarPencereAc();
  else if (alt === "engellenenler") engellenenlerPencereAc();
  else if (alt === "ios") {
    const icerik = document.getElementById("ayar-alt-pencere-icerik");
    if (icerik) icerik.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;"><button onclick="ayarAltEkranAc('ana')" style="width:auto;padding:6px 12px;margin:0;background:#eee;color:#111;">‹ Geri</button><b>🍎 iPhone Kurulumu</b></div><div style="font-size:13px;line-height:1.6;">1. Siteyi <b>Safari</b> tarayıcısında açın.<br>2. Alt menüdeki <b>Paylaş (⍐)</b> simgesine basın.<br>3. Listeden <b>"Ana Ekrana Ekle"</b> seçeneğine dokunun.<br>4. Ana ekrandaki ikondan uygulamayı açıp bildirim iznini onaylayın.</div>`;
  }
}

function engellenenlerPencereAc() {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!icerik) return;
  const liste = ayarlariGetir().engellenenler;
  icerik.innerHTML = `<div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
    <button onclick="ayarAltEkranAc('ana')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
    <b>🚫 Engellenenler</b></div>` +
    (liste.length ? liste.map(k => `<div class="ayar-satir"><span>${k.ad}</span><button onclick="engelKaldir('${k.kadi}')" style="width:auto; padding:4px 10px; margin:0; background:#00a884;">Engeli Kaldır</button></div>`).join("")
    : `<div style="color:#8696a0; text-align:center; padding:16px;">Engellenen kişi yok.</div>`);
}

function engelKaldir(kadi) {
  const ayar = ayarlariGetir();
  ayar.engellenenler = ayar.engellenenler.filter(x => x.kadi !== kadi);
  ayarlariKaydet(ayar);
  engellenenlerPencereAc();
  if (typeof sekmeSec === "function") sekmeSec(typeof aktifUstFiltre !== "undefined" ? aktifUstFiltre : "odalar", true);
}

function kisiIslemAltPencereAc(kadi, ad, odaKodu = "") {
  const modal = document.getElementById("modal-ayar");
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!modal || !icerik) return;
  const sessiz = ayarlariGetir().sessizeAlinanlar.includes(kadi);
  const gAd = ad.replace(/'/g, "\\'");
  modal.classList.remove("gizli");
  icerik.innerHTML = `<div style="font-weight:bold; margin-bottom:10px;">👤 ${ad}</div>
    <div class="ayar-satir" onclick="kisiyiSessizeAl('${kadi}','${gAd}')"><span>🔇 <b>Sessize Al</b></span><span style="color:#00a884; font-weight:bold;">${sessiz ? "✓" : ""}</span></div>
    <div class="ayar-satir" onclick="kisiyiEngelle('${kadi}','${gAd}')"><span style="color:#d32f2f;">🚫 <b>Engelle</b></span></div>
    <div class="ayar-satir" onclick="kisiSohbetiniSil('${kadi}','${odaKodu}')"><span style="color:#d32f2f;">🗑️ <b>Sohbeti Sil</b></span></div>
    <button class="ikincil" style="margin-top:10px;" onclick="ayarModalKapat()">İptal</button>`;
}

function kisiyiEngelle(kadi, ad) {
  const ayar = ayarlariGetir();
  if (!ayar.engellenenler.some(x => x.kadi === kadi)) ayar.engellenenler.push({ kadi, ad });
  ayarlariKaydet(ayar);
  ayarModalKapat();
  if (typeof sekmeSec === "function") sekmeSec(typeof aktifUstFiltre !== "undefined" ? aktifUstFiltre : "odalar", true);
}

function kisiyiSessizeAl(kadi, ad) {
  const ayar = ayarlariGetir();
  const i = ayar.sessizeAlinanlar.indexOf(kadi);
  if (i >= 0) ayar.sessizeAlinanlar.splice(i, 1); else ayar.sessizeAlinanlar.push(kadi);
  ayarlariKaydet(ayar);
  ayarModalKapat();
  if (typeof sekmeSec === "function") sekmeSec(typeof aktifUstFiltre !== "undefined" ? aktifUstFiltre : "odalar", true);
}

async function kisiSohbetiniSil(kadi, odaKodu) {
  ayarModalKapat();
  const hedefOda = odaKodu || (typeof tumVeri !== "undefined" && (tumVeri.odalar || []).find(o => String(o.oda_kodu).startsWith("ozel_") && String(o.oda_kodu).split("_").includes(kadi))?.oda_kodu) || "";
  if (!hedefOda || typeof sohbetiSil !== "function") return alert("Silinecek sohbet geçmişi bulunamadı.");
  aktifOda = hedefOda;
  await sohbetiSil();
  aktifOda = null;
}
function bildirimSesiDurdur() {
  if (window._aktifSesObj) {
    window._aktifSesObj.pause();
    window._aktifSesObj.currentTime = 0;
  }
}

function bildirimAyarPencereAc() {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!icerik) return;
  const ayar = ayarlariGetir();
  const sesler = [
    ["varsayilan", "🔔 Varsayılan Bildirim"],
    ["melodi1", "🎵 Dijital Melodi 1"],
    ["melodi2", "🎶 Dijital Melodi 2"],
    ["melodi3", "🎼 Dijital Melodi 3"],
    ["horoz", "🐓 Horoz Sesi"],
    ["kus", "🐦 Muhabbet Kuşu"],
    ["koyun", "🐑 Koyun Sesi"],
    ["sessiz", "🔇 Sessiz"]
  ];
  const ozelAd = ayar.ozelSesAd ? ` (${ayar.ozelSesAd})` : "";
    const izinDurum = ("Notification" in window) ? Notification.permission : "unsupported";
  const izinYazi = izinDurum === "granted" ? "✅ Bildirim İzni Açık" : (izinDurum === "denied" ? "🚫 Bildirim Engelli (Ayarlardan Açın)" : "📲 Cihaz Bildirimlerini Aktifleştir (iPhone/Android)");
  icerik.innerHTML = `<div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
    <button onclick="bildirimSesiDurdur(); ayarAltEkranAc('ana');" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">‹ Geri</button>
    <b>🔔 Bildirim Ayarı</b></div>
    <div class="ayar-satir" style="background:#f0fdf4;border-radius:8px;margin-bottom:8px;" onclick="if('Notification' in window){Notification.requestPermission().then(()=>{if(typeof pushAboneOl==='function')pushAboneOl();bildirimAyarPencereAc();});}"><span><b>${izinYazi}</b></span><span>›</span></div>` +
    sesler.map(([kod, ad]) => `<div class="ayar-satir" onclick="bildirimSesiSec('${kod}')"><span>${ad}</span><span>${(ayar.bildirimSesi || "varsayilan") === kod ? "✓" : ""}</span></div>`).join("") +
    `<div class="ayar-satir" onclick="ozelBildirimSesiYukle()"><span>📁 <b>Cihazdan Ses Seç</b>${ozelAd}</span><span>${ayar.bildirimSesi === "ozel" ? "✓" : ""}</span></div>`;
}

function dijitalMelodiCal(kod) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const t0 = ctx.currentTime;
    const dalga = (f, basla, sure) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.setValueAtTime(f, t0 + basla);
      g.gain.setValueAtTime(0.001, t0 + basla);
      g.gain.linearRampToValueAtTime(0.35, t0 + basla + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + basla + sure);
      o.connect(g); g.connect(ctx.destination);
      o.start(t0 + basla); o.stop(t0 + basla + sure + 0.02);

      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.07, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (d.length * 0.3));
      const n = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), ng = ctx.createGain();
      n.buffer = buf; flt.type = "bandpass"; flt.frequency.value = 5800; flt.Q.value = 2.5;
      ng.gain.setValueAtTime(0.16, t0 + basla);
      n.connect(flt); flt.connect(ng); ng.connect(ctx.destination);
      n.start(t0 + basla);
    };
    if (kod === "melodi1") {
      dalga(240, 0, 0.14); dalga(310, 0.18, 0.42); dalga(240, 0.65, 0.14);
    } else if (kod === "melodi2") {
      dalga(210, 0, 0.48); dalga(280, 0.54, 0.55);
    } else {
      dalga(230, 0, 0.13); dalga(230, 0.17, 0.13); dalga(345, 0.35, 0.52);
    }
  } catch (e) {}
}

function bildirimSesiSec(kod) {
  const ayar = ayarlariGetir();
  ayar.bildirimSesi = kod;
  ayarlariKaydet(ayar);
  bildirimAyarPencereAc();
  bildirimSesiDurdur();
  const dosyaMap = {
    melodi1: "/static/melodi1.mp3",
    melodi2: "/static/melodi2.mp3",
    melodi3: "/static/melodi3.mp3",
    horoz: "/static/horoz.mp3",
    kus: "/static/muhabbet%20ku%C5%9Fu.mp3",
    koyun: "/static/koyun.mp3"
  };
  if (dosyaMap[kod]) {
    window._aktifSesObj = new Audio(dosyaMap[kod]);
    window._aktifSesObj.play().catch(() => {});
  } else if (kod !== "sessiz") {
    dijitalMelodiCal(kod);
  }
}

window.seciliBildirimSesiCal = function(gonderenKadi) {
  try {
    const ayar = ayarlariGetir();
    if (gonderenKadi && Array.isArray(ayar.sessizeAlinanlar) && ayar.sessizeAlinanlar.includes(gonderenKadi)) return;
    const kod = ayar.bildirimSesi || "varsayilan";
    if (kod === "sessiz") return;
    bildirimSesiDurdur();
    if (kod === "ozel" && ayar.ozelSesData) {
      window._aktifSesObj = new Audio(ayar.ozelSesData);
      window._aktifSesObj.play().catch(() => {});
      return;
    }
    const dosyaMap = {
      melodi1: "/static/melodi1.mp3",
      melodi2: "/static/melodi2.mp3",
      melodi3: "/static/melodi3.mp3",
      horoz: "/static/horoz.mp3",
      kus: "/static/kus.mp3",
      koyun: "/static/koyun.mp3"
    };
    if (dosyaMap[kod]) {
      window._aktifSesObj = new Audio(dosyaMap[kod]);
      window._aktifSesObj.play().catch(() => {});
    } else {
      dijitalMelodiCal(kod);
    }
  } catch (e) {}
};
function ozelBildirimSesiYukle() {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.accept = "audio/*";
  inp.onchange = () => {
    const f = inp.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      const ayar = ayarlariGetir();
      ayar.bildirimSesi = "ozel";
      ayar.ozelSesData = r.result;
      ayar.ozelSesAd = f.name;
      ayarlariKaydet(ayar);
      bildirimAyarPencereAc();
      bildirimSesiDurdur();
      window._aktifSesObj = new Audio(r.result);
      window._aktifSesObj.play().catch(() => {});
    };
    r.readAsDataURL(f);
  };
  inp.click();
}
function iletisimBilgileriPencereAc() {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!icerik) return;
  icerik.innerHTML = `<div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
    <button onclick="ayarAltEkranAc('ana')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
    <b>📇 İletişim Bilgileri</b></div>
    <div class="ayar-satir" onclick="iletisimRehberGuncelle()" style="background:#f0fdf4; border-radius:8px; margin-bottom:10px;"><span id="rehber-guncelle-yazi">🔄 <b>Telefon Rehberini Eşitle / Güncelle</b></span><span>›</span></div>
    <input type="text" id="iletisim-ara-inp" oninput="iletisimListesiCiz(this.value)" placeholder="İsim veya telefon ara..." style="margin-bottom:10px;">
    <div id="iletisim-kisi-liste" style="max-height:50vh; overflow-y:auto;"></div>`;
  iletisimListesiCiz("");
}

function gizliSohbetKisileriGetir() {
    const anahtar = "haseha_gizli_sohbetler_" + (aktifKul?.kadi || "");
    try { return new Set(JSON.parse(localStorage.getItem(anahtar) || "[]")); } catch (e) { return new Set(); }
}

function gizliSohbetKisiEkle(hedefKadi) {
    const anahtar = "haseha_gizli_sohbetler_" + (aktifKul?.kadi || "");
    const set = gizliSohbetKisileriGetir();
    set.add(hedefKadi);
    localStorage.setItem(anahtar, JSON.stringify(Array.from(set)));
}

function iletisimListesiCiz(q) {
    const kutu = document.getElementById("iletisim-kisi-liste");
    if (!kutu) return;
    const ara = (q || "").toLowerCase().trim();
    const gizliler = gizliSohbetKisileriGetir();
    const liste = ((typeof tumVeri !== "undefined" && tumVeri.kisiler) || []).filter(k =>
        !gizliler.has(k.kadi) &&
        ((k.gorunen_ad || k.ad || "").toLowerCase().includes(ara) || (k.telefon || "").includes(ara) || (k.kadi || "").toLowerCase().includes(ara))
    );
    kutu.innerHTML = liste.length ? liste.map(k => {
        const gAd = (k.gorunen_ad || k.ad || k.kadi).replace(/'/g, "\\'");
        const oda = "ozel_" + [aktifKul?.kadi || "", k.kadi].sort().join("_");
        return `<div class="ayar-satir" style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <div style="flex:1; cursor:pointer;" onclick="ayarModalKapat(); if(typeof odayaGir==='function') odayaGir('${oda}','${gAd}');">
                <div><b>${k.gorunen_ad || k.ad || k.kadi}</b></div>
                <div style="font-size:12px; color:#667781;">📞 ${k.telefon || "Numara kayıtlı değil"}</div>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
                <button type="button" onclick="ayarModalKapat(); if(typeof odayaGir==='function') odayaGir('${oda}','${gAd}');" style="width:auto; margin:0; padding:6px 10px; background:#e8f5e9; color:#00a884; border:none; border-radius:8px; font-weight:bold; cursor:pointer;" title="Sohbeti Aç">💬</button>
                <button type="button" onclick="event.stopPropagation(); iletisimSohbetSil('${oda}','${k.kadi}','${gAd}');" style="width:auto; margin:0; padding:6px 10px; background:#ffebee; color:#c62828; border:none; border-radius:8px; font-weight:bold; cursor:pointer;" title="Sohbeti Sil">🗑️</button>
            </div>
        </div>`;
    }).join("") : `<div style="color:#8696a0; text-align:center; padding:16px;">Kayıtlı kişi bulunamadı.</div>`;
}

async function iletisimSohbetSil(odaKodu, hedefKadi, kisiAd) {
    if (!confirm(`${kisiAd} ile olan sohbet bağlantısı ve geçmişi silinsin mi?`)) return;
    try {
        const res = await fetch("/api/oda_sil", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ oda_kodu: odaKodu, benim_kadi: aktifKul?.kadi || "" })
        });
        const d = await res.json();
        if (d.ok) {
            gizliSohbetKisiEkle(hedefKadi);
            if (typeof tumVeri !== "undefined" && Array.isArray(tumVeri.kisiler)) {
                tumVeri.kisiler = tumVeri.kisiler.filter(k => k.kadi !== hedefKadi);
            }
            if (typeof anaEkraniAc === "function") await anaEkraniAc(true);
            iletisimListesiCiz(document.getElementById("iletisim-ara-inp")?.value || "");
            alert(d.mesaj || "Sohbet bağlantısı ve geçmişi silindi.");
        } else {
            alert(d.mesaj || "Sohbet silinemedi.");
        }
    } catch (e) {
        alert("Sunucu bağlantı hatası oluştu.");
    }
}

async function iletisimRehberGuncelle() {
  const yazi = document.getElementById("rehber-guncelle-yazi");
  if (yazi) yazi.innerHTML = "⏳ <b>Rehber güncelleniyor...</b>";
  try {
    if (typeof anaEkraniAc === "function") await anaEkraniAc(true);
    iletisimListesiCiz(document.getElementById("iletisim-ara-inp")?.value || "");
    if (yazi) yazi.innerHTML = "<span style='color:#00a884;'>✅ <b>Yapıldı: Rehber güncellendi</b></span>";
  } catch (e) {
    if (yazi) yazi.innerHTML = "<span style='color:#d32f2f;'>⚠️ <b>Yapılamadı: Bağlantı hatası</b></span>";
  }
}

function yeniSohbetMenuAc() {
  const modal = document.getElementById("modal-ayar");
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!modal || !icerik) return;
  document.body.appendChild(modal);
  modal.style.zIndex = "99999";
  modal.classList.remove("gizli");
  icerik.innerHTML = `<div style="font-weight:bold; margin-bottom:10px;">💬 Yeni Sohbet & Rehber</div>
    <div class="ayar-satir" onclick="yeniSohbetRehberGuncelle()" style="background:#f0fdf4; border-radius:8px; margin-bottom:8px;"><span id="fab-rehber-durum">🔄 <b>Telefon Rehberini Eşitle / Güncelle</b></span><span>›</span></div>
    <div class="ayar-satir" onclick="ayarModalKapat(); if(typeof rehberdenYeniSohbetAc==='function') rehberdenYeniSohbetAc(); const rm=document.getElementById('modal-rehber'); if(rm){document.body.appendChild(rm); rm.style.zIndex='99999';}"><span>👤 <b>Rehberden Kişi Seç / Yeni Sohbet</b></span><span>›</span></div>
    <button class="ikincil" style="margin-top:10px;" onclick="ayarModalKapat()">İptal</button>`;
}

async function yeniSohbetRehberGuncelle() {
  const el = document.getElementById("fab-rehber-durum");
  if (el) el.innerHTML = "⏳ <b>Güncelleniyor...</b>";
  try {
    if (typeof anaEkraniAc === "function") await anaEkraniAc(true);
    if (el) el.innerHTML = "<span style='color:#00a884;'>✅ <b>Yapıldı: Rehber güncellendi</b></span>";
  } catch (e) {
    if (el) el.innerHTML = "<span style='color:#d32f2f;'>⚠️ <b>Yapılamadı: Bağlantı hatası</b></span>";
  }
}

function _hedefKisiBul(el) {
  const satir = el?.closest("[onclick*='odayaGir']");
  if (!satir) return null;
  const oc = satir.getAttribute("onclick") || "";
  const m = oc.match(/odayaGir\(\s*'([^']+)'\s*,\s*'([^']+)'/);
  if (!m || !m[1].startsWith("ozel_")) return null;
  const benim = (aktifKul?.kadi || "").toLowerCase();
  const karsiKadi = m[1].replace("ozel_", "").split("_").find(p => p.toLowerCase() !== benim);
  return karsiKadi ? { kadi: karsiKadi, ad: m[2], oda: m[1] } : null;
}

let _basiliTmr = null;
document.addEventListener("touchstart", (e) => {
  const kisi = _hedefKisiBul(e.target);
  if (!kisi) return;
  _basiliTmr = setTimeout(() => kisiIslemAltPencereAc(kisi.kadi, kisi.ad, kisi.oda), 550);
}, { passive: true });
document.addEventListener("touchend", () => clearTimeout(_basiliTmr));
document.addEventListener("touchmove", () => clearTimeout(_basiliTmr));
document.addEventListener("contextmenu", (e) => {
  const kisi = _hedefKisiBul(e.target);
  if (kisi) {
    e.preventDefault();
    kisiIslemAltPencereAc(kisi.kadi, kisi.ad, kisi.oda);
  }
});

function _arayuzDuzelt() {
  const altYaz = document.querySelector(".alt-yaz");
  if (altYaz) {
    altYaz.style.display = "flex";
    altYaz.style.flexWrap = "nowrap";
    altYaz.style.alignItems = "center";
    const imza = Array.from(altYaz.querySelectorAll("div")).find(d => d.textContent.includes("HaSeHa 42"));
    if (imza) {
      imza.style.width = "100%";
      imza.style.textAlign = "center";
      imza.style.fontSize = "10px";
      imza.style.color = "#8696a0";
      imza.style.background = "#f0f2f5";
      imza.style.padding = "3px 0";
      altYaz.after(imza);
    }
  }
  const dahaFazla = document.getElementById("daha-fazla-alani");
  if (dahaFazla) {
    dahaFazla.querySelectorAll("button").forEach(btn => {
      if (btn.textContent.includes("Ayarlar")) btn.setAttribute("onclick", "ayarModalPencereAc()");
      if (btn.textContent.includes("Yeni Grup")) btn.setAttribute("onclick", "odaModalAc()");
    });
  }
  const liste = document.getElementById("sohbet-listesi") || document.getElementById("kisiler-listesi");
  if (liste && !document.getElementById("ana-ekran-grup-btn")) {
    const btn = document.createElement("div");
    btn.id = "ana-ekran-grup-btn";
    btn.style.cssText = "display:flex;align-items:center;justify-content:space-between;padding:11px 14px;background:#f0fdf4;border-bottom:1px solid #dcfce7;color:#075e54;font-weight:bold;font-size:14px;cursor:pointer;";
    btn.innerHTML = '<span>👥 Yeni Grup / Gizli Oda Oluştur</span><span style="font-size:18px;">+</span>';
    btn.onclick = () => { if (typeof window.odaModalAc === "function") window.odaModalAc(); };
    liste.parentNode.insertBefore(btn, liste);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", _arayuzDuzelt);
} else {
  _arayuzDuzelt();
}

setInterval(() => {
  if (typeof aktifOda === "undefined" || !String(aktifOda).startsWith("ozel_") || typeof tumVeri === "undefined" || !tumVeri || typeof aktifKul === "undefined" || !aktifKul) return;
  const benim = String(aktifKul.kadi || "").toLowerCase();
  const karsi = String(aktifOda).replace("ozel_", "").split("_").find(x => x.toLowerCase() !== benim);
  const kisi = (tumVeri.kisiler || []).find(k => String(k.kadi || "").toLowerCase() === String(karsi || "").toLowerCase());
  if (!kisi || !kisi.son_gorulme) return;
  document.querySelectorAll("div, span, marquee, p, small").forEach(el => {
    if (el.children.length === 0 && el.textContent && el.textContent.includes("bilinmiyor")) {
      el.textContent = el.textContent.replace(/bilinmiyor/gi, kisi.son_gorulme);
    }
  });
}, 500);

document.addEventListener("click", (e) => {
  const tiklanan = e.target.closest("button, .ayar-satir, div[onclick]");
  if (!tiklanan) return;
  const metin = (tiklanan.textContent || "").trim();
  const oc = tiklanan.getAttribute("onclick") || "";
  if (oc.includes("ayarModalAc") || (metin.includes("Ayarlar") && !tiklanan.closest("#modal-ayar"))) {
    e.preventDefault();
    e.stopPropagation();
    ayarModalPencereAc();
  } else if (oc.includes("odaModalAc") || metin.includes("Yeni Grup / Gizli Oda")) {
    e.preventDefault();
    e.stopPropagation();
    window.odaModalAc();
  }
}, true);
(function() {
  let perde = null;
  const perdeAc = () => {
    if (perde) return;
    perde = document.createElement("div");
    perde.style.cssText = "position:fixed;inset:0;background:#ece5dd;z-index:2147483647;display:flex;align-items:center;justify-content:center;font-size:15px;color:#075e54;font-weight:bold;";
    perde.textContent = "Postacı HaSeHa...";
    (document.body || document.documentElement).appendChild(perde);
  };
  const perdeKapat = () => { if (perde) { perde.remove(); perde = null; } };
  if (localStorage.length > 0) {
    perdeAc();
    setTimeout(perdeKapat, 3500);
  }

  const acHedefOda = (odaKodu, odaAdi) => {
    if (!odaKodu) { perdeKapat(); return; }
    perdeAc();
    let deneme = 0;
    const tmr = setInterval(() => {
      deneme++;
      const anaEkranAcik = !document.getElementById("giris-ekrani") || document.getElementById("giris-ekrani").classList.contains("gizli");
      if (anaEkranAcik && typeof aktifKul !== "undefined" && aktifKul && typeof odayaGir === "function" && typeof tumVeri !== "undefined" && tumVeri) {
        clearInterval(tmr);
        let ad = odaAdi || "Sohbet";
        if (String(odaKodu).startsWith("ozel_")) {
          const benim = String(aktifKul.kadi || "").toLowerCase();
          const karsi = String(odaKodu).replace("ozel_", "").split("_").find(x => x.toLowerCase() !== benim);
          const kisi = (tumVeri.kisiler || []).find(k => String(k.kadi || "").toLowerCase() === String(karsi || "").toLowerCase());
          if (kisi) ad = kisi.ad || kisi.gorunen_ad || kisi.kadi;
        }
        odayaGir(odaKodu, ad);
        setTimeout(perdeKapat, 80);
        history.replaceState({}, "", "/");
      } else if (deneme > 150) {
        clearInterval(tmr);
        perdeKapat();
      }
    }, 50);
  };

  const p = new URLSearchParams(window.location.search);
  const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const hedefOda = p.get("oda") || h.get("oda");
  const hedefAd = p.get("ad") || h.get("ad");
  if (hedefOda) {
    acHedefOda(hedefOda, hedefAd);
  } else if ("caches" in window) {
    caches.open("haseha-hedef").then(async (c) => {
      const res = await c.match("/hedef-oda");
      if (res) {
        const d = await res.json();
        await c.delete("/hedef-oda");
        if (d && d.oda_kodu && (Date.now() - (d.t || 0)) < 60000) acHedefOda(d.oda_kodu, d.oda_adi);
      }
    }).catch(() => {});
  }

  const sunucuSonBildirimKontrol = () => {
    let t = 0;
    const iv = setInterval(() => {
      t++;
      if (typeof aktifKul !== "undefined" && aktifKul && aktifKul.kadi) {
        clearInterval(iv);
        fetch(`/api/son_bildirim_oda?kadi=${encodeURIComponent(aktifKul.kadi)}`)
          .then(r => r.json())
          .then(d => {
            if (d && d.oda_kodu) acHedefOda(d.oda_kodu, d.oda_adi);
            else perdeKapat();
          })
          .catch(() => perdeKapat());
      } else if (t > 80) {
        clearInterval(iv);
        perdeKapat();
      }
    }, 50);
  };
  if (!hedefOda) sunucuSonBildirimKontrol();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") sunucuSonBildirimKontrol();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", (e) => {
      if (e.data?.tip === "bildirim_tiklandi" && e.data.oda_kodu) {
        acHedefOda(e.data.oda_kodu, e.data.oda_adi);
      }
    });
  }
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone = window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
if (isIos) {
  document.head.insertAdjacentHTML("beforeend", '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><link rel="apple-touch-icon" href="/static/ikon.png">');
  if (!isStandalone && !localStorage.getItem("iosKurulumKapat")) {
    const kutu = document.createElement("div");
    kutu.style.cssText = "position:fixed;bottom:14px;left:12px;right:12px;background:#075e54;color:#fff;padding:12px 14px;border-radius:12px;z-index:99999;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:space-between;gap:10px;";
    kutu.innerHTML = '<span>📱 <b>iPhone Kurulumu:</b> Alttaki <b>Paylaş (⍐)</b> butonuna basıp <b>"Ana Ekrana Ekle"</b> seçin.</span><button style="background:rgba(255,255,255,0.2);border:none;color:#fff;padding:5px 9px;border-radius:8px;font-weight:bold;">✕</button>';
    kutu.querySelector("button").onclick = () => { localStorage.setItem("iosKurulumKapat", "1"); kutu.remove(); };
    document.body.appendChild(kutu);
  }
}
})();

