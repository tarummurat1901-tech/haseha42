const AYAR_ANAHTAR = "haseha_ayarlar_v1";

function ayarlariGetir() {
  const varsayilan = { duvarKagidi: "", otomatikIndirme: "wifi", galeriyeKaydet: false, engellenenler: [], sessizeAlinanlar: [], bildirimSesi: "varsayilan" };
  try {
    return Object.assign(varsayilan, JSON.parse(localStorage.getItem(AYAR_ANAHTAR) || "{}"));
  } catch (e) { return varsayilan; }
}

function ayarlariKaydet(yeni) {
  localStorage.setItem(AYAR_ANAHTAR, JSON.stringify(yeni));
}

function ayarModalAc() {
  document.getElementById("modal-ayar")?.classList.remove("gizli");
  ayarAltEkranAc("ana");
}
function ayarModalKapat() {
  if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
  document.getElementById("modal-ayar")?.classList.add("gizli");
}
function ayarAltEkranAc(ekran) {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  if (!icerik) return;
  const ayar = ayarlariGetir();

  if (ekran === "ana") {
    icerik.innerHTML = `
      <div style="width:40px; height:4px; background:#ccc; border-radius:4px; margin:0 auto 12px;"></div>
      <div class="ayar-satir" onclick="ayarAltEkranAc('ayarlar')"><span>🛠️ <b>Ayarlar</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="iletisimBilgileriPencereAc()"><span>📇 <b>İletişim bilgileri</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="bildirimAyarPencereAc()"><span>🔔 <b>Bildirim ayarı</b></span><span>›</span></div>
      <button class="ikincil" style="margin-top:12px;" onclick="ayarModalKapat()">Kapat</button>`;
  } else if (ekran === "ayarlar") {
    icerik.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
        <button onclick="ayarAltEkranAc('ana')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
        <b>🛠️ Ayarlar</b>
      </div>
      <div class="ayar-satir" onclick="ayarAltEkranAc('hesap')"><span>👤 <b>1. Hesap ayarları</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="ayarAltEkranAc('sohbet')"><span>💬 <b>2. Sohbet ayarları</b></span><span>›</span></div>
      <div class="ayar-satir" onclick="ayarAltEkranAc('engellenenler')"><span>🚫 <b>3. Engellenenler listesi (${ayar.engellenenler.length})</b></span><span>›</span></div>`;
  } else if (ekran === "hesap") {
    const tel = (aktifKul && aktifKul.telefon) ? aktifKul.telefon : "Kayıtlı değil";
    const foto = (aktifKul && aktifKul.profil_foto) ? aktifKul.profil_foto : "";
    icerik.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
        <button onclick="ayarAltEkranAc('ayarlar')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
        <b>👤 Hesap Ayarları</b>
      </div>
      <div style="text-align:center; margin-bottom:12px;">
        <div style="width:76px; height:76px; border-radius:50%; margin:0 auto 8px; background:#e0f2f1; overflow:hidden; display:flex; align-items:center; justify-content:center; font-size:28px;">
          ${foto ? `<img src="${foto}" style="width:100%; height:100%; object-fit:cover;">` : "👤"}
        </div>
        <button onclick="profilFotoYukleSec()" style="width:auto; padding:7px 14px; font-size:13px; margin:0;">📷 Profil Fotoğrafı Ekle</button>
      </div>
      <div style="font-size:12px; color:#666; margin-bottom:4px;">📱 Kayıtlı Telefon Numarası (Değiştirilemez)</div>
      <input type="text" value="${tel}" readonly disabled style="background:#f0f2f5; color:#555; font-weight:bold;">
      <button onclick="hesapSilOnay()" style="background:#d32f2f; margin-top:10px;">🗑️ Hesap Silme</button>`;
  } else {
    ayarAltEkranDevam(ekran, icerik, ayar);
  }
}
function ayarAltEkranDevam(ekran, icerik, ayar) {
  if (ekran === "sohbet") {
    const indirmeAd = ayar.otomatikIndirme === "wifi" ? "Wi-Fi" : (ayar.otomatikIndirme === "wifi_sebeke" ? "Wi-Fi + Şebeke" : "Hiçbir zaman");
    icerik.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px;">
        <button onclick="ayarAltEkranAc('ayarlar')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
        <b>💬 Sohbet Ayarları</b>
      </div>
      <div style="margin-bottom:12px;">
        <div style="font-weight:bold; margin-bottom:6px;">🖼️ Sohbet Duvar Kağıdı</div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button onclick="duvarKagidiAyarla('#efeae2')" style="width:32px; height:32px; background:#efeae2; border:1px solid #bbb; margin:0; padding:0;"></button>
          <button onclick="duvarKagidiAyarla('#d9fdd3')" style="width:32px; height:32px; background:#d9fdd3; border:1px solid #bbb; margin:0; padding:0;"></button>
          <button onclick="duvarKagidiAyarla('#e3f2fd')" style="width:32px; height:32px; background:#e3f2fd; border:1px solid #bbb; margin:0; padding:0;"></button>
          <button onclick="duvarKagidiAyarla('#202c33')" style="width:32px; height:32px; background:#202c33; border:1px solid #bbb; margin:0; padding:0;"></button>
          <button onclick="duvarKagidiGaleriSec()" style="width:auto; padding:6px 10px; font-size:12px; margin:0;">📁 Galeriden</button>
        </div>
      </div>
      <div class="ayar-satir" onclick="otomatikIndirmePencereAc()">
        <span>⬇️ <b>Otomatik indirme</b> (${indirmeAd})</span><span>›</span>
      </div>
      <div style="padding:10px 0;">
        <div style="font-weight:bold; margin-bottom:6px;">📂 Galeriye kaydet (Postaci HaSeHa klasörü)</div>
        <div style="display:flex; gap:8px;">
          <button onclick="galeriKayitSec(true)" style="background:${ayar.galeriyeKaydet ? '#00a884' : '#e0e0e0'}; color:${ayar.galeriyeKaydet ? '#fff' : '#333'}; margin:0;">✅ Evet</button>
          <button onclick="galeriKayitSec(false)" style="background:${!ayar.galeriyeKaydet ? '#00a884' : '#e0e0e0'}; color:${!ayar.galeriyeKaydet ? '#fff' : '#333'}; margin:0;">❌ Hayır</button>
        </div>
      </div>`;
  } else if (ekran === "engellenenler") {
    const liste = ayar.engellenenler || [];
    const html = liste.length === 0
      ? `<div style="color:#777; padding:12px 0;">Engellenen kişi yok.</div>`
      : liste.map(k => `<div class="oge" oncontextmenu="event.preventDefault(); engelKaldirMenuAc('${k.kadi}','${(k.ad || k.kadi).replace(/'/g, "\\'")}')" ontouchstart="engelBasiliBaslat('${k.kadi}','${(k.ad || k.kadi).replace(/'/g, "\\'")}')" ontouchend="engelBasiliIptal()" style="background:#fff5f5; margin-bottom:6px; user-select:none;"><span>🚫 <b>${k.ad || k.kadi}</b></span><small style="color:#888;">Basılı tut</small></div>`).join("");
    icerik.innerHTML = `
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
        <button onclick="ayarAltEkranAc('ayarlar')" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
        <b>🚫 Engellenenler Listesi</b>
      </div>${html}`;
  }
}

function otomatikIndirmePencereAc() {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  const ayar = ayarlariGetir();
  const secenekler = [["wifi", "📶 Wi-Fi"], ["wifi_sebeke", "📡 Wi-Fi + Şebeke"], ["hicbir_zaman", "🚫 Hiçbir zaman"]];
  icerik.innerHTML = `<div style="font-weight:bold; margin-bottom:10px;">⬇️ Medya Otomatik İndirme</div>` +
    secenekler.map(([kod, ad]) => `<div class="ayar-satir" onclick="otomatikIndirmeAyarla('${kod}')"><span>${ad}</span><span>${ayar.otomatikIndirme === kod ? '✓' : ''}</span></div>`).join("") +
    `<button class="ikincil" style="margin-top:10px;" onclick="ayarAltEkranAc('sohbet')">Geri</button>`;
}

function otomatikIndirmeAyarla(kod) {
  const ayar = ayarlariGetir();
  ayar.otomatikIndirme = kod;
  ayarlariKaydet(ayar);
  ayarAltEkranAc("sohbet");
}

async function galeriKayitSec(evet) {
  if (evet) {
    try {
      const Fs = window.Capacitor?.Plugins?.Filesystem;
      if (Fs?.requestPermissions) {
        const p = await Fs.requestPermissions();
        if (p?.publicStorage === "denied") return alert("Dosyalama izni reddedildi!");
        await Fs.mkdir({ path: "Pictures/Postaci HaSeHa", directory: "EXTERNAL_STORAGE", recursive: true }).catch(() => {});
      }
    } catch (e) {}
  }
  const ayar = ayarlariGetir();
  ayar.galeriyeKaydet = !!evet;
  ayarlariKaydet(ayar);
  ayarAltEkranAc("sohbet");
}

function duvarKagidiAyarla(val) {
  const ayar = ayarlariGetir();
  ayar.duvarKagidi = val;
  ayarlariKaydet(ayar);
  duvarKagidiUygula();
  alert("Sohbet duvar kağıdı değiştirildi!");
}

function duvarKagidiUygula() {
  const alan = document.getElementById("mesajlar");
  const dk = ayarlariGetir().duvarKagidi;
  if (!alan) return;
  if (!dk) {
    alan.style.removeProperty("background-image");
    alan.style.setProperty("background-color", "#efeae2", "important");
  } else if (dk.startsWith("#")) {
    alan.style.setProperty("background-image", "none", "important");
    alan.style.setProperty("background-color", dk, "important");
  } else {
    alan.style.setProperty("background-image", `url('${dk}')`, "important");
    alan.style.setProperty("background-size", "cover", "important");
    alan.style.setProperty("background-position", "center", "important");
  }
}

function duvarKagidiGaleriSec() {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*";
  inp.onchange = async () => {
    const dosya = inp.files && inp.files[0];
    if (!dosya) return;
    const oku = new FileReader();
    oku.onload = () => { if (oku.result) duvarKagidiAyarla(oku.result); };
    oku.readAsDataURL(dosya);
  };
  inp.click();
}

function profilFotoYukleSec() {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*";
  inp.onchange = async () => {
    const dosya = inp.files && inp.files[0];
    if (!dosya) return;
    const oku = new FileReader();
    oku.onload = async () => {
      const img = new Image();
      img.onload = async () => {
        const c = document.createElement("canvas");
        const boyut = 220;
        c.width = boyut; c.height = boyut;
        const ctx = c.getContext("2d");
        const minKenar = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - minKenar) / 2, (img.height - minKenar) / 2, minKenar, minKenar, 0, 0, boyut, boyut);
        const veriUrl = c.toDataURL("image/jpeg", 0.82);
        if (typeof aktifKul !== "undefined" && aktifKul) {
          aktifKul.profil_foto = veriUrl;
          localStorage.setItem("hatirlanan_kul", JSON.stringify(aktifKul));
        }
        ayarAltEkranAc("hesap");
        alert("Profil fotoğrafınız güncellendi!");
        try {
          const fd = new FormData();
          fd.append("dosya", dosya);
          if (aktifKul && aktifKul.kadi) fd.append("kadi", aktifKul.kadi);
          await fetch("/api/profil_foto_yukle", { method: "POST", body: fd });
        } catch (e) {}
      };
      img.src = oku.result;
    };
    oku.readAsDataURL(dosya);
  };
  inp.click();
}

async function hesapSilOnay() {
  if (!confirm("Hesabınız kalıcı olarak silinsin mi?")) return;
  const d = await (await fetch("/api/hesap_sil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kadi: aktifKul.kadi }) })).json();
  alert(d.mesaj || "Hesap silindi.");
  if (d.ok) { localStorage.removeItem("hatirlanan_kul"); location.reload(); }
}

let _kisiBasiliT = null, _engelBasiliT = null;
function kisiBasiliBaslat(kadi, ad) { _kisiBasiliT = setTimeout(() => kisiIslemAltPencereAc(kadi, ad), 600); }
function kisiBasiliIptal() { clearTimeout(_kisiBasiliT); }
function engelBasiliBaslat(kadi, ad) { _engelBasiliT = setTimeout(() => engelKaldirMenuAc(kadi, ad), 600); }
function engelBasiliIptal() { clearTimeout(_engelBasiliT); }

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
  ayarlariKaydet(ayar); ayarModalKapat();
  if (typeof kisileriFiltrele === "function") kisileriFiltrele("");
  if (typeof sekmeSec === "function") sekmeSec(typeof aktifUstFiltre !== "undefined" ? aktifUstFiltre : "odalar", true);
}

function kisiyiSessizeAl(kadi, ad) {
  const ayar = ayarlariGetir();
  const i = ayar.sessizeAlinanlar.indexOf(kadi);
  if (i >= 0) ayar.sessizeAlinanlar.splice(i, 1); else ayar.sessizeAlinanlar.push(kadi);
  ayarlariKaydet(ayar); ayarModalKapat();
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

function engelKaldirMenuAc(kadi, ad) {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  icerik.innerHTML = `<div style="font-weight:bold; margin-bottom:10px;">🚫 ${ad}</div>
    <div class="ayar-satir" onclick="kisiEngelKaldir('${kadi}','${ad.replace(/'/g, "\\'")}')"><span style="color:#00a884;">✅ <b>Engeli Kaldır</b></span></div>
    <button class="ikincil" style="margin-top:10px;" onclick="ayarAltEkranAc('engellenenler')">İptal</button>`;
}

function kisiEngelKaldir(kadi, ad) {
  const ayar = ayarlariGetir();
  ayar.engellenenler = ayar.engellenenler.filter(x => x.kadi !== kadi);
  ayarlariKaydet(ayar); ayarAltEkranAc("engellenenler");
  if (typeof kisileriFiltrele === "function") kisileriFiltrele("");
  if (typeof sekmeSec === "function") sekmeSec(typeof aktifUstFiltre !== "undefined" ? aktifUstFiltre : "odalar", true);
}

window.addEventListener("DOMContentLoaded", () => setTimeout(duvarKagidiUygula, 300));

const _ayarYigini = [];
let _ayarGeriDonusIci = false;

function _ayarGecmiseIt(fn) {
  if (_ayarGeriDonusIci) return;
  _ayarYigini.push(fn);
  try { history.pushState({ ayarAdim: _ayarYigini.length }, ""); } catch (e) {}
}

function ayarBirBasamakGeriGit() {
  const modal = document.getElementById("modal-ayar");
  if (!modal || modal.classList.contains("gizli")) return false;
  if (_ayarYigini.length > 1) {
    _ayarYigini.pop();
    const onceki = _ayarYigini[_ayarYigini.length - 1];
    _ayarGeriDonusIci = true;
    try { onceki(); } finally { _ayarGeriDonusIci = false; }
  } else {
    _ayarYigini.length = 0;
    modal.classList.add("gizli");
  }
  return true;
}

const _origAyarModalKapat = ayarModalKapat;
ayarModalKapat = function() {
  _ayarYigini.length = 0;
  _origAyarModalKapat();
};

const _origAyarAltEkranAc = ayarAltEkranAc;
ayarAltEkranAc = function(ekran) {
  if (ekran === "ana") _ayarYigini.length = 0;
  _ayarGecmiseIt(() => _origAyarAltEkranAc(ekran));
  _origAyarAltEkranAc(ekran);
};

const _origOtoIndirmeAc = otomatikIndirmePencereAc;
otomatikIndirmePencereAc = function() {
  _ayarGecmiseIt(() => _origOtoIndirmeAc());
  _origOtoIndirmeAc();
};

const _origKisiIslemAc = kisiIslemAltPencereAc;
kisiIslemAltPencereAc = function(kadi, ad) {
  _ayarYigini.length = 0;
  _ayarGecmiseIt(() => _origKisiIslemAc(kadi, ad));
  _origKisiIslemAc(kadi, ad);
};

const _origEngelKaldirMenuAc = engelKaldirMenuAc;
engelKaldirMenuAc = function(kadi, ad) {
  _ayarGecmiseIt(() => _origEngelKaldirMenuAc(kadi, ad));
  _origEngelKaldirMenuAc(kadi, ad);
};

window.addEventListener("popstate", () => {
  ayarBirBasamakGeriGit();
});

document.addEventListener("backbutton", (e) => {
  if (ayarBirBasamakGeriGit()) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

window.addEventListener("load", () => {
  try {
    const CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (CapApp && typeof CapApp.addListener === "function") {
      CapApp.addListener("backButton", () => {
        ayarBirBasamakGeriGit();
      });
    }
  } catch (e) {}
  if (typeof window.odayaGir === "function" && !window._duvarKagidiOdaSarmali) {
    window._duvarKagidiOdaSarmali = true;
    const _origOdayaGir = window.odayaGir;
    window.odayaGir = async function(...args) {
      await _origOdayaGir.apply(this, args);
           duvarKagidiUygula();
    };
  }
});

let _evrenselBasiliTimer = null;
let _evrenselBaslangicXY = null;

function _hedefKisiBul(el) {
  const oge = el && el.closest ? el.closest(".oge") : null;
  if (!oge) return null;
  const onclickMetin = oge.getAttribute("onclick") || (oge.querySelector("[onclick]")?.getAttribute("onclick") || "");
  const m = onclickMetin.match(/odayaGir\(\s*'([^']+)'\s*,\s*'([^']+)'/);
  if (m && m[1].startsWith("ozel_")) {
    const parcalar = m[1].replace("ozel_", "").split("_");
    const benim = (typeof aktifKul !== "undefined" && aktifKul && aktifKul.kadi) ? aktifKul.kadi : "";
    const karsiKadi = parcalar.find(p => p !== benim) || parcalar[0];
    return { kadi: karsiKadi, ad: m[2], oda: m[1] };
  }
  return null;
}

document.addEventListener("touchstart", (e) => {
  const kisi = _hedefKisiBul(e.target);
  if (!kisi) return;
  const t = e.touches && e.touches[0];
  _evrenselBaslangicXY = t ? { x: t.clientX, y: t.clientY } : null;
  clearTimeout(_evrenselBasiliTimer);
  _evrenselBasiliTimer = setTimeout(() => {
    kisiIslemAltPencereAc(kisi.kadi, kisi.ad, kisi.oda || "");
  }, 550);
}, { passive: true });

document.addEventListener("touchmove", (e) => {
  if (!_evrenselBasiliTimer || !_evrenselBaslangicXY) return;
  const t = e.touches && e.touches[0];
  if (t && (Math.abs(t.clientX - _evrenselBaslangicXY.x) > 12 || Math.abs(t.clientY - _evrenselBaslangicXY.y) > 12)) {
    clearTimeout(_evrenselBasiliTimer);
    _evrenselBasiliTimer = null;
  }
}, { passive: true });

document.addEventListener("touchend", () => {
  clearTimeout(_evrenselBasiliTimer);
  _evrenselBasiliTimer = null;
}, { passive: true });

document.addEventListener("contextmenu", (e) => {
  const kisi = _hedefKisiBul(e.target);
  if (kisi) {
    e.preventDefault();
    kisiIslemAltPencereAc(kisi.kadi, kisi.ad, kisi.oda || "");
  }
});
function bildirimAyarPencereAc() {
  const icerik = document.getElementById("ayar-alt-pencere-icerik");
  const ayar = ayarlariGetir();
  const sesler = [
    ["varsayilan", "🔔 Varsayılan (Çift Ton)"],
    ["horoz", "🐓 Horoz Ötüşü"],
    ["muhabbet kuşu", "🦜 Muhabbet Kuşu"],
    ["koyun", "🐑 Koyun Sesi"],
    ["melodi", "🎵 Yumuşak Melodi"],
    ["sessiz", "🔇 Sessiz"]
  ];
  const ozelAd = ayar.ozelSesAd ? ` (${ayar.ozelSesAd})` : "";
    icerik.innerHTML = `<div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
    <button onclick="if(typeof bildirimSesiDurdur==='function')bildirimSesiDurdur(); ayarAltEkranAc('ana');" style="width:auto; padding:6px 12px; margin:0; background:#eee; color:#111;">← Geri</button>
    <b>🔔 Bildirim Sesi</b></div>` +
    sesler.map(([kod, ad]) => `<div class="ayar-satir" onclick="bildirimSesiSec('${kod}')"><span>${ad}</span><span>${(ayar.bildirimSesi || "varsayilan") === kod ? "✓" : ""}</span></div>`).join("") +
        `<div class="ayar-satir" onclick="ozelBildirimSesiYukle()"><span>📁 <b>Cihazdan Ses Seç</b>${ozelAd}</span><span>${ayar.bildirimSesi === "ozel" ? "✓" : "›"}</span></div>`;
}

function bildirimSesiSec(kod) {

  const ayar = ayarlariGetir();
  ayar.bildirimSesi = kod;
  ayarlariKaydet(ayar);
  bildirimAyarPencereAc();
  if (kod !== "sessiz" && typeof bildirimSesiCal === "function") bildirimSesiCal();
}

function ozelBildirimSesiYukle() {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "audio/*";
  inp.onchange = () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    if (f.size > 1500000) return alert("Ses dosyası en fazla 1.5 MB olmalıdır.");
    const r = new FileReader();
    r.onload = () => {
      const ayar = ayarlariGetir();
      ayar.bildirimSesi = "ozel";
      ayar.ozelSesData = r.result;
      ayar.ozelSesAd = f.name.slice(0, 18);
      ayarlariKaydet(ayar);
      bildirimAyarPencereAc();
         if (typeof bildirimSesiCal === "function") bildirimSesiCal();
    };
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

function iletisimListesiCiz(q) {
  const kutu = document.getElementById("iletisim-kisi-liste");
  if (!kutu) return;
  const ara = (q || "").toLowerCase().trim();
  const liste = ((typeof tumVeri !== "undefined" && tumVeri.kisiler) || []).filter(k =>
    !ara || (k.ad || "").toLowerCase().includes(ara) || (k.telefon || "").includes(ara) || (k.kadi || "").toLowerCase().includes(ara)
  );
  kutu.innerHTML = liste.length ? liste.map(k => {
    const gAd = (k.ad || k.kadi).replace(/'/g, "\\'");
    const oda = ["ozel", aktifKul?.kadi || "", k.kadi].sort((a, b) => a === "ozel" ? -1 : (b === "ozel" ? 1 : a.localeCompare(b))).join("_");
    return `<div class="ayar-satir" onclick="ayarModalKapat(); if(typeof odayaGir==='function') odayaGir('${oda}','${gAd}');">
      <div><div><b>${k.ad || k.kadi}</b></div><div style="font-size:12px; color:#667781;">📞 ${k.telefon || "Numara kayıtlı değil"}</div></div>
      <span style="color:#00a884; font-weight:bold;">💬</span></div>`;
  }).join("") : `<div style="color:#8696a0; text-align:center; padding:16px;">Kayıtlı kişi bulunamadı.</div>`;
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
  modal.classList.remove("gizli");
  icerik.innerHTML = `<div style="font-weight:bold; margin-bottom:10px;">💬 Yeni Sohbet & Rehber</div>
    <div class="ayar-satir" onclick="yeniSohbetRehberGuncelle()" style="background:#f0fdf4; border-radius:8px; margin-bottom:8px;"><span id="fab-rehber-durum">🔄 <b>Telefon Rehberini Eşitle / Güncelle</b></span><span>›</span></div>
       <div class="ayar-satir" onclick="ayarModalKapat(); if(typeof rehberdenYeniSohbetAc==='function') rehberdenYeniSohbetAc();"><span>👤 <b>Rehberden Kişi Seç / Yeni Sohbet</b></span><span>›</span></div>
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
window.addEventListener("DOMContentLoaded", () => {
  window.ayarModalAc = () => { if (typeof ayarModalPencereAc === "function") ayarModalPencereAc(); };
  window.odaModalAc = () => { document.getElementById("modal-oda")?.classList.remove("gizli"); };

  const altYaz = document.querySelector(".alt-yaz");
  if (altYaz) {
    altYaz.style.flexWrap = "wrap";
    const imza = Array.from(altYaz.querySelectorAll("div")).find(d => d.textContent.includes("HaSeHa 42"));
    if (imza) {
      imza.style.width = "100%";
      imza.style.textAlign = "center";
      altYaz.after(imza);
    }
  }
});

