let sesMedyaKaydedici = null;
let sesParcalari = [];
let sesKayitAktif = false;
let sesSayacTimer = null;
let sesSaniye = 0;

function mesajButonGuncelle() {
  const inp = document.getElementById("mesaj-input");
  const mik = document.getElementById("ikon-sag-mikrofon");
  const gon = document.getElementById("ikon-sag-gonder");
  if (!inp || !mik || !gon || sesKayitAktif) return;
  if (inp.value.trim().length > 0) {
    mik.classList.add("gizli");
    gon.classList.remove("gizli");
  } else {
    gon.classList.add("gizli");
    mik.classList.remove("gizli");
  }
}

function sagAksiyonTikla() {
  const inp = document.getElementById("mesaj-input");
  if (inp && inp.value.trim().length > 0 && !sesKayitAktif) {
    mesajGonder();
    setTimeout(mesajButonGuncelle, 30);
  } else {
    sesKayitToggle();
  }
}

async function sohbetKisiPaylas() {
  let ad = "", tel = "";
  try {
    const RehberSec = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.RehberSec;
    if (RehberSec && typeof RehberSec.sec === "function") {
      const res = await RehberSec.sec();
      if (!res || !res.telefon) return;
      ad = res.ad || res.telefon;
      tel = res.telefon;
    } else if ("contacts" in navigator && "ContactsManager" in window) {
      const secilen = await navigator.contacts.select(["name", "tel"], { multiple: false });
      if (!secilen || !secilen.length) return;
      ad = (secilen[0].name && secilen[0].name[0]) || "Rehber Kişisi";
      tel = (secilen[0].tel && secilen[0].tel[0]) || "";
    } else {
      ad = prompt("Kişi adını girin:") || "";
      tel = prompt("Telefon numarasını girin:") || "";
    }
  } catch (e) {}
  if (!tel) return;
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  const metin = `👤 Kişi Kartı:\n${ad}\n📞 ${tel}`;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ tip: "mesaj", oda_kodu: aktifOda, kadi: aktifKul.kadi, etiket: etiket, icerik: metin }));
  }
}

async function sesKayitToggle() {
  const btn = document.getElementById("btn-sag-aksiyon");
  const mikHtml = '<svg id="ikon-sag-mikrofon" width="23" height="23" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z"/></svg><svg id="ikon-sag-gonder" class="gizli" width="22" height="22" viewBox="0 0 24 24" fill="#ffffff"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>';
  if (!sesKayitAktif) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      sesParcalari = [];
      const mime = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : (MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "");
      sesMedyaKaydedici = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      sesMedyaKaydedici.ondataavailable = (e) => { if (e.data && e.data.size > 0) sesParcalari.push(e.data); };
      sesMedyaKaydedici.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const uzanti = (sesMedyaKaydedici.mimeType || "").includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(sesParcalari, { type: sesMedyaKaydedici.mimeType || "audio/webm" });
        if (blob.size < 500) return;
        const fd = new FormData();
        fd.append("dosya", blob, "sesli_mesaj_" + Date.now() + "." + uzanti);
        try {
          const res = await fetch("/api/dosya_yukle", { method: "POST", body: fd });
          const d = await res.json();
          if (!d.ok) return alert(d.mesaj || "Ses yüklenemedi");
          const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ tip: "mesaj", oda_kodu: aktifOda, kadi: aktifKul.kadi, etiket: etiket, icerik: "🎤 Sesli Mesaj", dosya_adi: d.dosya_adi, dosya_yolu: d.dosya_yolu }));
          }
        } catch (err) {
          alert("Ses gönderilemedi: " + err.message);
        }
      };
      sesMedyaKaydedici.start();
      sesKayitAktif = true;
      sesSaniye = 0;
      btn.style.background = "#d32f2f";
      btn.style.color = "#ffffff";
      btn.style.fontSize = "12px";
      btn.style.fontWeight = "700";
      btn.innerText = "⏹ 0s";
      sesSayacTimer = setInterval(() => {
        sesSaniye++;
        btn.innerText = "⏹ " + sesSaniye + "s";
      }, 1000);
    } catch (e) {
      alert("Mikrofon izni alınamadı: " + e.message);
    }
  } else {
    sesKayitAktif = false;
    clearInterval(sesSayacTimer);
    btn.style.background = "#00a884";
    btn.innerHTML = mikHtml;
    mesajButonGuncelle();
    if (sesMedyaKaydedici && sesMedyaKaydedici.state !== "inactive") {
      sesMedyaKaydedici.stop();
    }
  }
}

let secimHaritaObj = null;
let secimIsaretci = null;
let mevcutKoordinat = { enlem: 38.4237, boylam: 27.1428 };
let seciliKoordinat = { enlem: 38.4237, boylam: 27.1428 };
let canliIzlemeId = null;
async function konumGonder() {
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.KonumIzin) {
        const izinSonuc = await window.Capacitor.Plugins.KonumIzin.kontrol();
        if (!izinSonuc.izinVerildi) return;
    }

    if (!navigator.geolocation) {
    return alert("Cihaziniz konum paylasimini desteklemiyor.");
    }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      mevcutKoordinat = { enlem: pos.coords.latitude, boylam: pos.coords.longitude };
      seciliKoordinat = { ...mevcutKoordinat };
      haritaSecimPenceresiAc(true);
    },
    (err) => {
      if (err.code === 1) {
        alert("Konum izni engellenmis gorunuyor. Tarayici adres cubugundaki izin simgesinden veya uygulama ayarlarindan Konum iznine 'Izin Ver' secin.");
      } else {
        navigator.geolocation.getCurrentPosition(
          (pos2) => {
            mevcutKoordinat = { enlem: pos2.coords.latitude, boylam: pos2.coords.longitude };
            seciliKoordinat = { ...mevcutKoordinat };
            haritaSecimPenceresiAc(true);
          },
          () => {
            haritaSecimPenceresiAc(false);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
        );
      }
    },
    { enableHighAccuracy: true, timeout: 6000, maximumAge: 30000 }
  );
}

function haritaSecimPenceresiAc(gpsBulundu) {
  document.getElementById("modal-harita").classList.remove("gizli");
  document.getElementById("harita-bilgi").innerText = gpsBulundu
    ? "Mevcut konumunuz bulundu. Haritaya dokunarak farkli bir yer de secebilirsiniz."
    : "GPS sinyali zayif; haritada istediginiz noktaya dokunarak konum secebilirsiniz.";

  setTimeout(() => {
    if (!secimHaritaObj) {
      secimHaritaObj = L.map("secim-haritasi").setView([seciliKoordinat.enlem, seciliKoordinat.boylam], 16);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap"
      }).addTo(secimHaritaObj);
      secimIsaretci = L.circleMarker([seciliKoordinat.enlem, seciliKoordinat.boylam], {
        radius: 11,
        color: "#ffffff",
        weight: 3,
        fillColor: "#d32f2f",
        fillOpacity: 1
      }).addTo(secimHaritaObj);
      secimHaritaObj.on("click", (e) => {
        seciliKoordinat = { enlem: e.latlng.lat, boylam: e.latlng.lng };
        secimIsaretci.setLatLng([e.latlng.lat, e.latlng.lng]);
        document.getElementById("harita-bilgi").innerText = `Secili Nokta: ${e.latlng.lat.toFixed(5)}, ${e.latlng.lng.toFixed(5)}`;
      });
    } else {
      secimHaritaObj.invalidateSize();
      secimHaritaObj.setView([seciliKoordinat.enlem, seciliKoordinat.boylam], 16);
      secimIsaretci.setLatLng([seciliKoordinat.enlem, seciliKoordinat.boylam]);
    }
  }, 200);
}

function haritaModalKapat() {
  document.getElementById("modal-harita").classList.add("gizli");
}

function haritadanKonumGonder(tur) {
  const hedef = (tur === "mevcut") ? mevcutKoordinat : seciliKoordinat;
  const enlem = hedef.enlem.toFixed(6);
  const boylam = hedef.boylam.toFixed(6);
  const protokol = "https:" + "//";
  const haritaLink = protokol + "maps.google." + "com/?q=" + enlem + "," + boylam;
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  const baslik = (tur === "mevcut") ? "📍 Mevcut Konumum" : "📌 Secili Konum";

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      tip: "mesaj",
      oda_kodu: aktifOda,
      kadi: aktifKul.kadi,
      etiket: etiket,
      icerik: `${baslik}: ${haritaLink}`,
      dosya_adi: "",
      dosya_yolu: ""
    }));
    haritaModalKapat();
  } else {
    wsBaglan();
    alert("Baglanti yenileniyor, lutfen 2 saniye sonra tekrar deneyin.");
  }
}

function canliKonumBaslat() {
  const enlem = mevcutKoordinat.enlem.toFixed(6);
  const boylam = mevcutKoordinat.boylam.toFixed(6);
  const protokol = "https:" + "//";
  const haritaLink = protokol + "maps.google." + "com/?q=" + enlem + "," + boylam;
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;

  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      tip: "mesaj",
      oda_kodu: aktifOda,
      kadi: aktifKul.kadi,
      etiket: etiket,
      icerik: `CANLI_KONUM:${haritaLink}`,
      dosya_adi: "",
      dosya_yolu: ""
    }));
    haritaModalKapat();
  } else {
    wsBaglan();
    alert("Baglanti yenileniyor, lutfen 2 saniye sonra tekrar deneyin.");
  }

  if (navigator.geolocation) {
    if (canliIzlemeId !== null) navigator.geolocation.clearWatch(canliIzlemeId);
    canliIzlemeId = navigator.geolocation.watchPosition(
      (pos) => {
        if (ws && ws.readyState === WebSocket.OPEN && aktifOda) {
          ws.send(JSON.stringify({
            tip: "canli_konum",
            oda_kodu: aktifOda,
            kadi: aktifKul.kadi,
            etiket: etiket,
            enlem: pos.coords.latitude,
            boylam: pos.coords.longitude,
            aktif: true
          }));
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }
}

function canliKonumGuncellemesiGeldi(m) {}
async function epostaAt(veriStr) {
  const v = JSON.parse(decodeURIComponent(veriStr));
  const alici = prompt("Gonderilecek E-Posta Adresi:");
  if (!alici) return;
  const res = await fetch("/api/eposta_gonder", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({alici: alici, konu: `Sohbet Paylasimi - ${v.etiket}`, icerik: `${v.etiket}:\n${v.icerik}`, dosya_yolu: v.dosya_yolu})
  });
  const d = await res.json();
  alert(d.mesaj);
}

function odaModalAc() { document.getElementById("modal-oda").classList.remove("gizli"); }
async function odaOlustur() {
  const res = await fetch("/api/oda_olustur", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({oda_adi: document.getElementById("yeni-oda-adi").value, gizli_sifre: document.getElementById("yeni-oda-sifre").value})
  });
  const d = await res.json();
  if (!d.ok) return alert(d.mesaj);
  document.getElementById("modal-oda").classList.add("gizli");
  anaEkraniAc();
}

function ayarModalAc() {
  document.getElementById("p-ad").value = aktifKul.gorunen_ad;
  document.getElementById("p-tel").value = aktifKul.telefon || "";
  document.getElementById("p-unvan").value = aktifKul.unvan;
  document.getElementById("modal-ayar").classList.remove("gizli");
}

async function profilKaydet() {
  const res = await fetch("/api/profil_guncelle", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({
      kullanici_adi: aktifKul.kadi,
      gorunen_ad: document.getElementById("p-ad").value,
      telefon: document.getElementById("p-tel").value,
      unvan: document.getElementById("p-unvan").value
    })
  });
  const d = await res.json();
  aktifKul.gorunen_ad = d.gorunen_ad;
  aktifKul.telefon = d.telefon;
  aktifKul.unvan = d.unvan;
  localStorage.setItem("hatirlanan_kul", JSON.stringify(aktifKul));
  alert("Profil guncellendi!");
  anaEkraniAc();
}

async function smtpKaydet() {
  const res = await fetch("/api/smtp_kaydet", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({smtp_kul: document.getElementById("s-kul").value, smtp_sif: document.getElementById("s-sif").value, smtp_srv: document.getElementById("s-srv").value, smtp_prt: document.getElementById("s-prt").value})
  });
  const d = await res.json();
  alert(d.mesaj);
}
async function uygulamayiPaylas() {
  const link = location.origin;
  const mesaj = `HaSeHa Mesaj uygulamasini telefonuna kurmak icin su baglantiya tikla ve Chrome'da 'Uygulamayi yukle' secenegine bas:\n${link}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: "HaSeHa Mesaj", text: mesaj, url: link });
    } catch (e) {}
  } else {
    navigator.clipboard.writeText(mesaj);
    alert("Uygulama kurulum baglantisi panoya kopyalandi!");
  }
}

async function pushTestEt() {
  if (!("Notification" in window)) return alert("Bu tarayici bildirim desteklemiyor.");
  const izin = await Notification.requestPermission();
  if (izin !== "granted") return alert("Bildirim izni kapali! Telefon Ayarlari -> Uygulamalar -> HaSeHa Mesaj -> Bildirimler bolumunden izin verin.");
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) {
    await pushAboneligiBaslat();
    const yeniSub = await reg.pushManager.getSubscription();
    if (!yeniSub) return alert("Push aboneligi olusturulamadi (Google Play Hizmetleri veya VAPID anahtari eksik).");
  }
  const res = await fetch("/api/push_test", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({ kadi: aktifKul.kadi })
  });
  const d = await res.json();
  alert(d.mesaj);
}

