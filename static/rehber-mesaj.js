async function rehberdenYeniSohbetAc() {
    let ad = "";
    let tel = "";
    try {
      const RehberSec = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.RehberSec;
      const Contacts = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Contacts;
      if (RehberSec && typeof RehberSec.sec === "function") {
        const res = await RehberSec.sec();
        if (!res || !res.telefon) return;
        ad = res.ad || res.telefon;
        tel = res.telefon;
      } else if (Contacts && typeof Contacts.pickContact === "function") {
        const res = await Contacts.pickContact({ projection: { name: true, phones: true } });
        const c = res && res.contact;
        if (!c) return;
        ad = (c.name && c.name.display) || "Rehber Kişisi";
        tel = (c.phones && c.phones[0] && c.phones[0].number) || "";
      } else if ("contacts" in navigator && "ContactsManager" in window) {
        const secilen = await navigator.contacts.select(["name", "tel"], { multiple: false });
        if (!secilen || !secilen.length) return;
        ad = (secilen[0].name && secilen[0].name[0]) || "Rehber Kişisi";
        tel = (secilen[0].tel && secilen[0].tel[0]) || "";
      } else {
        tel = prompt("Telefon numarasını girin (Örn: 05551234567):") || "";
        ad = tel;
      }
    } catch (e) {
      return;
    }
    if (!tel) return alert("Seçilen kişide geçerli bir telefon numarası bulunamadı.");

    try {
      const r = await fetch("/api/rehber_kontrol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isteyen_kadi: aktifKul.kadi, telefon: tel })
      });
      const d = await r.json();
      if (d.bulundu) {
        const kayitliIsim = (ad && ad.trim()) ? ad.trim() : (d.etiket || tel);
        localStorage.setItem("haseha_rehber_ad_" + d.oda_kodu, kayitliIsim);
        if (typeof verileriYukle === "function") verileriYukle();
        odayaGir(d.oda_kodu, kayitliIsim, false);
      } else {
        davetHedefKisi = { ad: ad || tel, tel: tel };
        document.getElementById("davet-kisi-baslik").textContent = ad || tel;
        document.getElementById("davet-kisi-alt").textContent = `${tel} numarasında HaSeHa Mesaj yüklü değil. Nasıl davet etmek istersiniz?`;
        document.getElementById("modal-davet").classList.remove("gizli");
      }
    } catch (err) {
      alert("Sunucu kontrolü sırasında bağlantı hatası oluştu.");
    }
  }
  async function davetLinkGonder() {
    const metin = `Merhaba ${davetHedefKisi.ad}, güvenli sesli ve görüntülü görüşmek için HaSeHa Mesaj uygulamasını indir: ${window.location.origin}`;

    document.getElementById("modal-davet").classList.add("gizli");
    try {
      const Share = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
      if (Share && typeof Share.share === "function") {
        await Share.share({ title: "HaSeHa Mesaj Daveti", text: metin, url: window.location.origin, dialogTitle: "Bağlantıyı Gönder" });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: "HaSeHa Mesaj", text: metin, url: window.location.origin });
        return;
      }
    } catch (e) {}
    window.location.href = `sms:${davetHedefKisi.tel}?body=${encodeURIComponent(metin)}`;
  }

  async function _kurBaglantisiPaylas(kurLink) {
  const hedefAd = (typeof davetHedefKisi !== "undefined" && davetHedefKisi && davetHedefKisi.ad) ? davetHedefKisi.ad : "";
  const metin = `Merhaba${hedefAd ? " " + hedefAd : ""}, Postacı HaSeHa uygulamasını hemen indirmek ve kurmak için dokun:\n${kurLink}`;
  try {
    const Share = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if (Share && typeof Share.share === "function") {
      await Share.share({ title: "Postacı HaSeHa Kurulum", text: metin, url: kurLink, dialogTitle: "Uygulamayı Gönder" });
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: "Postacı HaSeHa Kurulum", text: metin, url: kurLink });
      return;
    }
  } catch (e) {}
  if (typeof davetHedefKisi !== "undefined" && davetHedefKisi && davetHedefKisi.tel) {
    const ayrac = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "&" : "?";
    window.location.href = `sms:${davetHedefKisi.tel}${ayrac}body=${encodeURIComponent(metin)}`;
    return;
  }
  if (navigator.clipboard) {
    try { await navigator.clipboard.writeText(metin); } catch (e) {}
  }
  alert("Engelsiz kurulum bağlantısı panoya kopyalandı:\n" + kurLink);
}

async function davetApkGonder() {
  document.getElementById("modal-davet").classList.add("gizli");
  const kurLink = window.location.origin + "/kur";
  try {
    const kontrolRes = await fetch("/paket-indir", { method: "HEAD" });
    if (kontrolRes.ok) {
      await _kurBaglantisiPaylas(kurLink);
      return;
    }
  } catch (e) {}

  const secici = document.createElement("input");
  secici.type = "file";
  secici.accept = ".apk,application/vnd.android.package-archive";
    secici.onchange = async () => {
        const dosya = secici.files && secici.files[0];
        if (!dosya) return;
        if (!dosya.name.toLowerCase().endsWith(".apk")) {
            return alert("Lütfen geçerli bir .apk dosyası seçin.");
        }
        const parcaBoyut = 2 * 1024 * 1024; // 2 MB parcalar
        const toplamParca = Math.max(1, Math.ceil(dosya.size / parcaBoyut));
        const durumEl = document.createElement("div");
        durumEl.style.cssText = "position:fixed; bottom:20px; left:50%; transform:translateX(-50%); background:#075e54; color:#fff; padding:10px 18px; border-radius:20px; font-size:13px; font-weight:bold; z-index:999999; box-shadow:0 4px 12px rgba(0,0,0,0.3);";
        durumEl.textContent = "📦 APK Yükleniyor: %0";
        document.body.appendChild(durumEl);

        try {
            let sonSonuc = null;
            for (let i = 0; i < toplamParca; i++) {
                const bas = i * parcaBoyut;
                const son = Math.min(dosya.size, bas + parcaBoyut);
                const parcaBlob = dosya.slice(bas, son);
                const fd = new FormData();
                fd.append("dosya", parcaBlob, dosya.name);
                fd.append("parca_no", String(i));
                fd.append("toplam_parca", String(toplamParca));

                const res = await fetch("/api/apk_yukle", { method: "POST", body: fd });
                const hamText = await res.text();
                let d;
                try {
                    d = JSON.parse(hamText);
                } catch (parseErr) {
                    throw new Error(`Sunucu yanıt hatası (HTTP ${res.status})`);
                }
                if (!d.ok) throw new Error(d.mesaj || "APK yüklenemedi.");
                sonSonuc = d;
                const yuzde = Math.round(((i + 1) / toplamParca) * 100);
                durumEl.textContent = `📦 APK Yükleniyor: %${yuzde}`;
            }
            durumEl.remove();
            await _kurBaglantisiPaylas((sonSonuc && sonSonuc.kur_link) || kurLink);
        } catch (err) {
            durumEl.remove();
            alert("APK sunucuya yüklenirken hata oluştu: " + err.message);
        }
    };
    secici.click();
}

async function rehberAktarBaslat() {
  if ("contacts" in navigator && "ContactsManager" in window) {
    try {
      const secilenler = await navigator.contacts.select(["name", "tel"], { multiple: true });
      if (secilenler && secilenler.length > 0) {
        const hamListe = [];
        secilenler.forEach(k => {
          const ad = (k.name && k.name[0]) || "Isimsiz Kisi";
          (k.tel || []).forEach(t => hamListe.push({ ad: ad, tel: t }));
        });
        await rehberListesiniIsle(hamListe);
        return;
      }
    } catch (e) {}
  }
  document.getElementById("vcf-dosya").click();
}

async function vcfRehberYukle(inp) {
  const dosya = inp.files[0];
  if (!dosya) return;
  const metin = await dosya.text();
  const kartlar = metin.split(/BEGIN:VCARD/i);
  const hamListe = [];
  kartlar.forEach(kart => {
    const adMatch = kart.match(/^FN[^:]*:(.*)$/im);
    const ad = adMatch ? adMatch[1].trim() : "Rehber Kisisi";
    const telMatches = kart.match(/^TEL[^:]*:(.*)$/gim) || [];
    telMatches.forEach(satir => {
      const tel = satir.split(":").slice(1).join(":").trim();
      if (tel) hamListe.push({ ad: ad, tel: tel });
    });
  });
  inp.value = "";
  if (hamListe.length === 0) return alert("Secilen dosyada gecerli telefon numarasi bulunamadi.");
  await rehberListesiniIsle(hamListe);
}

async function rehberListesiniIsle(hamListe) {
  const temizMap = new Map();
  hamListe.forEach(item => {
    const rakam = (item.tel || "").replace(/\D/g, "");
    const son10 = rakam.length >= 10 ? rakam.slice(-10) : "";
    if (son10 && !temizMap.has(son10)) {
      temizMap.set(son10, { ad: item.ad, telefon: son10 });
    }
  });
  const tekilListe = Array.from(temizMap.values());
  const res = await fetch("/api/rehber_eslestir", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ benim_kadi: aktifKul.kadi, numaralar: tekilListe.map(x => x.telefon) })
  });
  const d = await res.json();
  const eslesenMap = new Map((d.eslesenler || []).map(e => [e.telefon, e]));
  rehberKisileri = tekilListe.map(k => {
    const kayitli = eslesenMap.get(k.telefon);
    return {
      rehber_ad: k.ad,
      telefon: k.telefon,
      kullaniyor: Boolean(kayitli),
      kadi: kayitli ? kayitli.kadi : "",
      gorunen_ad: kayitli ? kayitli.gorunen_ad : k.ad,
      unvan: kayitli ? kayitli.unvan : ""
    };
  });
  localStorage.setItem("kayitli_rehber", JSON.stringify(rehberKisileri));
  alert(`${rehberKisileri.length} kisi tarandi: ${rehberKisileri.filter(x => x.kullaniyor).length} kisi uygulamayi kullaniyor.`);
  kisileriFiltrele("");
}

function kisileriFiltrele(aranan) {
  const listeKutu = document.getElementById("kayitli-kisi-listesi");
  if (!listeKutu) return;
  const q = (aranan || "").toLowerCase().trim();
  listeKutu.innerHTML = "";

  const kullananMap = new Map();
  tumVeri.kisiler.forEach(k => {
    const tel = (k.telefon || "").slice(-10);
    kullananMap.set(tel || k.kadi, {
      kadi: k.kadi,
      gorunen_ad: k.gorunen_ad,
      unvan: k.unvan || "",
      telefon: tel
    });
  });

  const kullanmayanListe = [];
  rehberKisileri.forEach(r => {
    if (r.kullaniyor && r.kadi) {
      if (!kullananMap.has(r.telefon)) {
        kullananMap.set(r.telefon, {
          kadi: r.kadi,
          gorunen_ad: r.gorunen_ad || r.rehber_ad,
          unvan: r.unvan || "",
          telefon: r.telefon
        });
      }
    } else if (!kullananMap.has(r.telefon)) {
      kullanmayanListe.push({
        gorunen_ad: r.rehber_ad,
        telefon: r.telefon
      });
    }
  });

  const kullananlar = Array.from(kullananMap.values()).filter(k =>
    (k.gorunen_ad && k.gorunen_ad.toLowerCase().includes(q)) ||
    (k.unvan && k.unvan.toLowerCase().includes(q)) ||
    (k.telefon && k.telefon.includes(q))
  );

  const kullanmayanlar = kullanmayanListe.filter(k =>
    (k.gorunen_ad && k.gorunen_ad.toLowerCase().includes(q)) ||
    (k.telefon && k.telefon.includes(q))
  );

  let html = "";

  html += `<div style="background:#e8f5e9; border-bottom:2px solid #81c784;">`;
  html += `<div style="padding:10px 14px; color:#1b5e20; font-size:13px; font-weight:bold;">✅ Uygulamayi Kullanan Kisiler (${kullananlar.length})</div>`;
  if (kullananlar.length === 0) {
    html += `<div style="padding:12px 14px; background:#fff; color:#777; font-size:13px;">Uygulamayi kullanan kisi bulunamadi.</div>`;
  } else {
        kullananlar.forEach(k => {
      if (typeof ayarlariGetir === "function" && ayarlariGetir().engellenenler.some(e => e.kadi === k.kadi)) return;
      const ozelKod = "ozel_" + [aktifKul.kadi, k.kadi].sort().join("_");
      const unv = k.unvan ? ` - ${k.unvan}` : "";
      const guvenliAd = (k.gorunen_ad || k.kadi).replace(/'/g, "\\'");
      html += `
        <div class="oge" style="background:#f9fdf9; user-select:none;" oncontextmenu="event.preventDefault(); if(typeof kisiIslemAltPencereAc==='function') kisiIslemAltPencereAc('${k.kadi}', '${guvenliAd}')" ontouchstart="if(typeof kisiBasiliBaslat==='function') kisiBasiliBaslat('${k.kadi}', '${guvenliAd}')" ontouchend="if(typeof kisiBasiliIptal==='function') kisiBasiliIptal()" ontouchmove="if(typeof kisiBasiliIptal==='function') kisiBasiliIptal()">
          <span style="flex:1; font-weight:500;" onclick="odayaGir('${ozelKod}', '${guvenliAd}', false)">👤 ${k.gorunen_ad}${unv}</span>
          <button onclick="event.stopPropagation(); ozelSohbetTemizle('${ozelKod}', '${guvenliAd}')" style="width:auto; background:#ffebee; color:#c62828; padding:6px 10px; margin:0; font-size:13px;" title="Sohbeti Temizle">🗑️</button>
        </div>`;
    });
  }
  html += `</div>`;

    if (kullanmayanlar.length > 0) {
        html += `<div style="padding:10px 14px; background:#fff8e1; border-bottom:1px solid #ffe082; color:#e65100; font-size:13px; font-weight:bold; margin-top:6px;">📩 Henüz Kullanmayanlar - Basılı Tutarak Davet Et (${kullanmayanlar.length})</div>`;
        kullanmayanlar.forEach(k => {
            const guvenliAd = (k.gorunen_ad || "Rehber Kişisi").replace(/'/g, "\\'");
            html += `
                <div class="oge" style="user-select:none; cursor:pointer;"
                     oncontextmenu="event.preventDefault(); davetSecenekPencereAc('${k.telefon}', '${guvenliAd}')"
                     ontouchstart="window._davetBasiliTimer = setTimeout(() => davetSecenekPencereAc('${k.telefon}', '${guvenliAd}'), 550)"
                     ontouchend="clearTimeout(window._davetBasiliTimer)"
                     ontouchmove="clearTimeout(window._davetBasiliTimer)"
                     onclick="davetSecenekPencereAc('${k.telefon}', '${guvenliAd}')">
                    <div style="flex:1;">
                        <div style="font-weight:500;">${k.gorunen_ad}</div>
                        <div style="font-size:12px; color:#777;">0${k.telefon} <span style="color:#e65100; font-size:11px;">(Davet için dokun / basılı tut)</span></div>
                    </div>
                    <span style="background:#075e54; color:#fff; padding:6px 11px; border-radius:8px; font-size:12px; font-weight:bold;">Davet Et</span>
                </div>`;
        });
    }

  listeKutu.innerHTML = html;
}

async function ozelSohbetTemizle(kod, ad) {
  if (!confirm(`${ad} ile olan tum mesaj gecmisi kalici olarak silinsin mi?`)) return;
  const res = await fetch("/api/oda_sil", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({oda_kodu: kod, benim_kadi: aktifKul.kadi})
  });
  const d = await res.json();
  alert(d.mesaj);
  anaEkraniAc();
}

async function numaraSorgula(hamTel) {
  const temiz = (hamTel || "").replace(/\D/g, "");
  const son10 = temiz.length >= 10 ? temiz.slice(-10) : temiz;
  if (son10.length < 10) return alert("Lutfen 10 haneli gecerli bir telefon numarasi girin.");
  const res = await fetch("/api/numara_kontrol", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({benim_kadi: aktifKul.kadi, telefon: son10})
  });
  const d = await res.json();
  if (!d.ok) return alert(d.mesaj);
  if (d.kayitli) {
    const vRes = await fetch(`/api/veriler?kadi=${aktifKul.kadi}`);
    tumVeri = await vRes.json();
    odayaGir(d.oda_kodu, d.oda_adi, false);
  } else {
    const alan = document.getElementById("liste-alani");
    const eski = document.getElementById("davet-sonuc");
    if (eski) eski.remove();
    alan.insertAdjacentHTML("afterbegin", `
      <div id="davet-sonuc" style="padding:14px; background:#fff8e1; border-bottom:2px solid #ffb300;">
        <div style="font-weight:bold; color:#e65100; margin-bottom:8px;">⚠️ 0${son10} numarasinda HaSeHa Mesaj kurulu degil.</div>
        <button onclick="smsDavetGonder('${son10}')" style="background:#075e54; margin:0;">💬 SMS ile Davet Et</button>
      </div>
    `);
  }
}

function davetSecenekPencereAc(son10, kisiAd) {
    const eski = document.getElementById("davet-secenek-modal");
    if (eski) eski.remove();
    const ad = kisiAd || ("0" + (son10 || "").replace(/\D/g, "").slice(-10));
    const temiz10 = (son10 || "").replace(/\D/g, "").slice(-10);

    const modal = document.createElement("div");
    modal.id = "davet-secenek-modal";
    modal.style.cssText = "position:fixed; inset:0; background:rgba(0,0,0,0.55); z-index:99999; display:flex; align-items:center; justify-content:center; padding:16px;";
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    modal.innerHTML = `
        <div style="background:#fff; width:100%; max-width:360px; border-radius:16px; padding:18px; box-shadow:0 10px 30px rgba(0,0,0,0.25); font-family:inherit;">
            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                <b style="font-size:16px; color:#075e54;">📩 ${ad} Davet Et</b>
                <button type="button" onclick="document.getElementById('davet-secenek-modal').remove()" style="width:auto; margin:0; padding:4px 10px; background:#f0f2f5; color:#333; border:none; border-radius:8px; font-weight:bold; cursor:pointer;">✕</button>
            </div>
            <p style="font-size:13px; color:#54656f; margin:0 0 14px 0;">Karşı tarafın telefon veya SMS engellerine takılmadan kurulum yapabilmesi için gönderim yöntemini seçin:</p>
            <div style="display:flex; flex-direction:column; gap:10px;">
                <button type="button" onclick="apkSmsDavetGonder('${temiz10}'); document.getElementById('davet-secenek-modal').remove();" style="width:100%; margin:0; padding:12px; background:#00a884; color:#fff; border:none; border-radius:10px; font-size:14px; font-weight:bold; cursor:pointer; text-align:left; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:20px;">📦</span>
                    <div>
                        <div>APK Dosyasını Gönder (SMS Gönder)</div>
                        <div style="font-size:11px; font-weight:normal; opacity:0.9;">Operatör engeline takılmayan kurulum adresi</div>
                    </div>
                </button>
                <button type="button" onclick="webLinkDavetGonder('${temiz10}', '${ad.replace(/'/g, "\\'")}'); document.getElementById('davet-secenek-modal').remove();" style="width:100%; margin:0; padding:12px; background:#0288d1; color:#fff; border:none; border-radius:10px; font-size:14px; font-weight:bold; cursor:pointer; text-align:left; display:flex; align-items:center; gap:10px;">
                    <span style="font-size:20px;">🌐</span>
                    <div>
                        <div>Web'den İndirmek İçin (Link Bağlantısı)</div>
                        <div style="font-size:11px; font-weight:normal; opacity:0.9;">WhatsApp / Paylaş menüsü ile indirme bağlantısı</div>
                    </div>
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

function apkSmsDavetGonder(son10) {
    const temiz = (son10 || "").replace(/\D/g, "").slice(-10);
    const smsTel = "0" + temiz;
    // Operator SMS link engelini asmak icin protokolsüz (/kur) kurulum adresi
    const alanAdi = location.host + "/kur";
    const hamMetin = `Merhaba, seninle HaSeHa Mesaj uzerinden haberlesmek istiyorum. Kurulum paketini indirmek icin tarayicinin adres cubuguna su adresi yazip acabilirsin: ${alanAdi}`;
    const ayrac = /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "&" : "?";
    const link = document.createElement("a");
    link.href = "sms:" + smsTel + ayrac + "body=" + encodeURIComponent(hamMetin);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

async function webLinkDavetGonder(son10, kisiAd) {
    const kurUrl = location.origin + "/kur";
    const paylasMetin = `Merhaba ${kisiAd || ""}, HaSeHa Mesaj uygulamasini indirmek ve hemen kullanmak icin baglanti:`;
    if (navigator.share) {
        try {
            await navigator.share({ title: "HaSeHa Mesaj Kurulum", text: paylasMetin, url: kurUrl });
            return;
        } catch (e) {}
    }
    try {
        await navigator.clipboard.writeText(`${paylasMetin} ${kurUrl}`);
        alert("Kurulum bağlantısı panoya kopyalandı! İstediğiniz sohbet uygulamasından yapıştırıp gönderebilirsiniz.");
    } catch (e) {
        prompt("Bağlantıyı kopyalayıp gönderin:", `${paylasMetin} ${kurUrl}`);
    }
}

function smsDavetGonder(son10) {
    davetSecenekPencereAc(son10, "");
}

const mesajHafizaMap = {};

function okunduBildir(kod) {
  if (!kod || !aktifKul) return;
  fetch("/api/mesaj_durum", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({oda_kodu: kod, kadi: aktifKul.kadi, durum: "okundu"})
  }).catch(() => {});
}

async function odayaGir(kod, ad, kilitli) {
  if (kilitli) {
    const p = prompt("Bu gizli sohbet odasi sifrelidir. Parolayi girin:");
    if (p === null) return;
    const r = await fetch("/api/oda_dogrula", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({oda_kodu: kod, sifre: p})
    });
    const d = await r.json();
    if (!d.ok) return alert(d.mesaj);
  }
  aktifOda = kod;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({tip: "katil", oda_kodu: kod}));
  }
  document.getElementById("ana-ekran").classList.add("gizli");
  document.getElementById("sohbet-alani").classList.remove("gizli");
  document.getElementById("sohbet-baslik").innerText = ad;
  document.getElementById("btn-oda-sil").classList.toggle("gizli", kod === "genel");
  const res = await fetch(`/api/mesajlar/${kod}?kadi=${encodeURIComponent(aktifKul.kadi)}`);
  const liste = await res.json();
  const kutu = document.getElementById("mesajlar");
  kutu.innerHTML = "";
  liste.forEach(mesajCiz);
  okunduBildir(kod);
}

function listeyeDon() {
  aktifOda = null;
  anaEkraniAc();
}

async function sohbetiSil() {
  if (!aktifOda || aktifOda === "genel") return;
  const uyari = aktifOda.startsWith("ozel_")
    ? "Bu ozel sohbet gecmisi sadece sizin telefonunuzdan silinsin mi?"
    : "Bu sohbet odasi ve icindeki tum mesajlar kalici olarak silinsin mi?";
  if (!confirm(uyari)) return;
  const res = await fetch("/api/oda_sil", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({oda_kodu: aktifOda, benim_kadi: aktifKul.kadi})
  });
  const d = await res.json();
  alert(d.mesaj);
  if (d.ok) listeyeDon();
}

const bendenSilinenIdler = new Set(JSON.parse(localStorage.getItem("benden_silinen_idler") || "[]").map(Number));

function silinenIdKaydet(id) {
  bendenSilinenIdler.add(Number(id));
  localStorage.setItem("benden_silinen_idler", JSON.stringify(Array.from(bendenSilinenIdler)));
}

async function mesajSil(id, tur = "benden") {
  const onayMetni = tur === "herkesten"
    ? "Bu mesaj herkesten kalici olarak silinsin mi?"
    : "Bu mesaj sadece sizin ekraninizdan silinsin mi?";
  if (!confirm(onayMetni)) return;
  const res = await fetch("/api/mesaj_sil", {
    method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({id: id, oda_kodu: aktifOda, kadi: aktifKul.kadi, tur: tur})
  });
  const d = await res.json();
  if (!d.ok) return alert(d.mesaj || "Mesaj silinemedi.");
  silinenIdKaydet(id);
  const el = document.getElementById(`msg-${id}`);
  if (el) el.remove();
}

let seciliMesajObj = null;
let basiliTutZamanlayici = null;
let cokluSecimModu = false;
const seciliMesajIdleri = new Set();

function emojiBarKapat() {
  const bar = document.getElementById("emoji-tepki-bar");
  if (bar) bar.classList.add("gizli");
}

function tumMesajlariSec() {
    document.querySelectorAll("#mesajlar .mesaj-satir").forEach(satir => {
        const id = Number(satir.dataset.msgId);
        if (id && !seciliMesajIdleri.has(id)) {
            cokluMesajSecimDegistir(id, true);
        }
    });
}

function mesajSecimVeEmojiAc(m, balonEl) {
    const guncelM = mesajHafizaMap[m.id] || m;
    seciliMesajObj = guncelM;
    cokluSecimModu = true;
    seciliMesajIdleri.clear();
    document.getElementById("mesajlar").classList.add("coklu-secim-aktif");
    const islemBar = document.getElementById("coklu-islem-bar");
    islemBar.classList.remove("gizli");
    if (!document.getElementById("btn-hepsini-sec")) {
        const hepsiniSecBtn = document.createElement("button");
        hepsiniSecBtn.id = "btn-hepsini-sec";
        hepsiniSecBtn.type = "button";
        hepsiniSecBtn.textContent = "☑️ Hepsini Seç";
        hepsiniSecBtn.style.cssText = "width:auto; margin:0; padding:6px 10px; font-size:12px; background:#e8f5e9; color:#1b5e20; border:1px solid #81c784; border-radius:8px; font-weight:bold; cursor:pointer;";
        hepsiniSecBtn.onclick = (e) => {
            e.stopPropagation();
            tumMesajlariSec();
        };
        islemBar.insertBefore(hepsiniSecBtn, islemBar.firstChild);
    }
    cokluMesajSecimDegistir(guncelM.id, true);
}

document.addEventListener("click", (e) => {
  const bar = document.getElementById("emoji-tepki-bar");
  if (bar && !bar.classList.contains("gizli") && !bar.contains(e.target) && !e.target.closest(".balon")) {
    emojiBarKapat();
  }
  if (cokluSecimModu && !e.target.closest(".balon") && !e.target.closest(".mesaj-secim-kutusu") && !e.target.closest("#coklu-islem-bar") && !e.target.closest("#emoji-tepki-bar") && !e.target.closest(".modal")) {
    cokluSecimKapat();
  }
});

async function mesajaTepkiGonder(emoji) {
  emojiBarKapat();
  cokluSecimKapat();
  if (!seciliMesajObj) return;
  try {
    const res = await fetch("/api/mesaj_tepki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: seciliMesajObj.id, oda_kodu: aktifOda, kadi: aktifKul.kadi, emoji: emoji })
    });
    const d = await res.json();
    if (d.ok) {
      if (mesajHafizaMap[seciliMesajObj.id]) mesajHafizaMap[seciliMesajObj.id].tepkiler = d.tepkiler;
      tepkiRozetGuncelle(seciliMesajObj.id, d.tepkiler);
    }
  } catch (e) {}
}

function tepkiRozetGuncelle(msgId, tepkiler) {
  const kutu = document.getElementById(`tepki-${msgId}`);
  if (!kutu) return;
  if (!tepkiler || tepkiler.length === 0) {
    kutu.innerHTML = "";
    return;
  }
  const sayim = {};
  tepkiler.forEach(t => { sayim[t.emoji] = (sayim[t.emoji] || 0) + 1; });
  kutu.innerHTML = Object.entries(sayim).map(([emj, adet]) => adet > 1 ? `${emj}${adet}` : emj).join(" ");
}
function genisEmojiPanelAc() {
  emojiBarKapat();
  document.getElementById("modal-genis-emoji").classList.remove("gizli");
  ekPanelSekmeSec("emojiler");
}

function ekPanelSekmeSec(tur) {
  ["emojiler", "cikartmalar", "reels"].forEach(s => {
    const btn = document.getElementById("sekme-" + s);
    if (btn) btn.classList.toggle("aktif", s === tur);
  });
  const icerik = document.getElementById("ek-panel-icerik");
  if (tur === "emojiler") {
    const liste = ["❤️","👍","🙏","😂","😢","🇹🇷","🧿","😍","🥰","😘","😎","🥳","🤩","🤔","😮","😡","👏","🙌","🤝","💪","🔥","✨","🎉","💯","🌹","🌸","☕","🎂","🎁","⚡"];
    icerik.innerHTML = `<div class="ek-icerik-izgara">${liste.map(e => `<button class="emoji-sec-btn" onclick="document.getElementById('modal-genis-emoji').classList.add('gizli'); mesajaTepkiGonder('${e}')">${e}</button>`).join("")}</div>`;
  } else if (tur === "cikartmalar") {
    const cikartmalar = [
      { ad: "Harika!", ikon: "🌟" }, { ad: "Teşekkürler", ikon: "💐" },
      { ad: "Tamamdır", ikon: "👌" }, { ad: "Güldüm", ikon: "🤣" },
      { ad: "Süper", ikon: "🚀" }, { ad: "Kalp", ikon: "💖" }
    ];
    icerik.innerHTML = `<div style="display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-top:10px;">${cikartmalar.map(c => `<div class="reels-kart" onclick="document.getElementById('modal-genis-emoji').classList.add('gizli'); mesajaTepkiGonder('${c.ikon}')"><div style="font-size:28px;">${c.ikon}</div><div>${c.ad}</div></div>`).join("")}</div>`;
  } else {
    const reelsler = [
      { baslik: "😂 Kahkaha Klibi", emoji: "🤣" },
      { baslik: "👏 Alkış Efekti", emoji: "👏" },
      { baslik: "❤️ Kalp Yağmuru", emoji: "💖" },
      { baslik: "🔥 Efsane An", emoji: "🔥" }
    ];
    icerik.innerHTML = `<div style="display:grid; grid-template-columns:repeat(2,1fr); gap:8px; margin-top:10px;">${reelsler.map(r => `<div class="reels-kart" onclick="document.getElementById('modal-genis-emoji').classList.add('gizli'); mesajaTepkiGonder('${r.emoji}')"><div style="font-size:26px; margin-bottom:4px;">${r.emoji}</div><div>${r.baslik}</div></div>`).join("")}</div>`;
  }
}

function uygulamaIciIletAc() {
  emojiBarKapat();
  const liste = seciliMesajlariSiraliGetir();
  if (liste.length === 0) return alert("Lütfen iletilecek en az 1 mesaj seçin.");
  const hedefKutu = document.getElementById("ilet-hedef-listesi");
  hedefKutu.innerHTML = "";
  const odalar = (tumVeri && tumVeri.odalar) ? tumVeri.odalar.filter(o => o.oda_kodu !== "genel") : [];
  if (odalar.length === 0) {
    hedefKutu.innerHTML = `<div style="color:#667781; font-size:13px; padding:12px;">İletilecek başka sohbet bulunamadı.</div>`;
  } else {
    odalar.forEach(o => {
      const ad = rehberIsmiGetir(o.oda_kodu, o.oda_adi);
      const guvenliAd = ad.replace(/'/g, "\\'");
      hedefKutu.innerHTML += `<div class="oge" onclick="seciliMesajlariOdayaIlet('${o.oda_kodu}', '${guvenliAd}')"><span>${String(o.oda_kodu).startsWith("ozel_") ? "👤" : "👥"} <b>${ad}</b></span><span style="color:#00a884; font-weight:bold;">Gönder ➤</span></div>`;
    });
  }
  document.getElementById("modal-uygulama-ilet").classList.remove("gizli");
}

function seciliMesajlariOdayaIlet(hedefOdaKodu, hedefOdaAdi) {
  const liste = seciliMesajlariSiraliGetir();
  document.getElementById("modal-uygulama-ilet").classList.add("gizli");
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    wsBaglan();
    return alert("Bağlantı yenileniyor, lütfen tekrar deneyin.");
  }
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  liste.forEach(m => {
    ws.send(JSON.stringify({
      tip: "mesaj",
      oda_kodu: hedefOdaKodu,
      kadi: aktifKul.kadi,
      etiket: etiket,
      icerik: m.icerik ? `↪️ ${m.icerik}` : "",
      dosya_adi: m.dosya_adi || "",
      dosya_yolu: m.dosya_yolu || ""
    }));
  });
  cokluSecimKapat();
  alert(`${liste.length} mesaj "${hedefOdaAdi}" sohbetine iletildi.`);
}

function cokluSecimKapat() {
  cokluSecimModu = false;
  seciliMesajIdleri.clear();
  emojiBarKapat();
  document.getElementById("mesajlar").classList.remove("coklu-secim-aktif");
  document.getElementById("coklu-islem-bar").classList.add("gizli");
  document.querySelectorAll(".mesaj-secim-kutusu").forEach(cb => cb.checked = false);
  document.querySelectorAll(".balon.secili-balon").forEach(b => b.classList.remove("secili-balon"));
}

function cokluMesajSecimDegistir(id, zorlaDurum = null) {
  const numId = Number(id);
  const yeniDurum = zorlaDurum !== null ? zorlaDurum : !seciliMesajIdleri.has(numId);
  if (yeniDurum) seciliMesajIdleri.add(numId);
  else seciliMesajIdleri.delete(numId);

  const cb = document.getElementById(`cb-msg-${numId}`);
  if (cb) cb.checked = yeniDurum;
  const balon = document.getElementById(`balon-${numId}`);
  if (balon) balon.classList.toggle("secili-balon", yeniDurum);

  if (seciliMesajIdleri.size === 0 && cokluSecimModu) {
    cokluSecimKapat();
  } else if (seciliMesajIdleri.size > 1) {
    emojiBarKapat();
  }
}

function seciliMesajlariSiraliGetir() {
  const sirali = [];
  document.querySelectorAll("#mesajlar .mesaj-satir").forEach(satir => {
    const id = Number(satir.dataset.msgId);
    if (seciliMesajIdleri.has(id) && mesajHafizaMap[id]) {
      sirali.push(mesajHafizaMap[id]);
    }
  });
  return sirali;
}

function cokluMetinHazirla(liste) {
  return liste.map(m => {
    const tamDosyaUrl = m.dosya_yolu ? (location.origin + m.dosya_yolu) : "";
    const parca = [m.icerik, tamDosyaUrl].filter(Boolean).join(" ");
    return `[${m.tarih}] ${m.etiket}: ${parca}`;
  }).join("\n\n");
}
async function cokluMesajPaylas() {
  emojiBarKapat();
  const liste = seciliMesajlariSiraliGetir();
  if (liste.length === 0) return alert("Lütfen en az 1 mesaj seçin.");
  const metin = cokluMetinHazirla(liste);
  try {
    const Share = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
    if (Share && typeof Share.share === "function") {
      await Share.share({ title: "HaSeHa Mesaj Paylaşımı", text: metin, dialogTitle: "Mesajları Paylaş" });
      cokluSecimKapat();
      return;
    }
    if (navigator.share) {
      await navigator.share({ title: "HaSeHa Mesaj", text: metin });
      cokluSecimKapat();
      return;
    }
  } catch (e) {}
  navigator.clipboard.writeText(metin);
  alert(`${liste.length} mesaj paylaşım için panoya kopyalandı!`);
  cokluSecimKapat();
}

let _bekleyenSilSecimCoz = null;
function mesajSilSecimYap(secim) {
  const modal = document.getElementById("modal-mesaj-sil-onay");
  if (modal) modal.classList.add("gizli");
  if (_bekleyenSilSecimCoz) {
    const fn = _bekleyenSilSecimCoz;
    _bekleyenSilSecimCoz = null;
    fn(secim);
  }
}

async function cokluMesajSil() {
  emojiBarKapat();
  const liste = seciliMesajlariSiraliGetir();
  if (liste.length === 0) return alert("Lütfen silinecek en az 1 mesaj seçin.");

  const hepsiBenimVeYeni = liste.every(m => {
    const gecen = m.olusturma_ts ? (Date.now() - Number(m.olusturma_ts)) : 999999;
    return (m.kadi === aktifKul.kadi) && (gecen <= 120000);
  });

  const modal = document.getElementById("modal-mesaj-sil-onay");
  const baslik = document.getElementById("mesaj-sil-baslik");
  const btnHerkesten = document.getElementById("btn-sil-herkesten");
  if (baslik) baslik.innerText = `${liste.length} mesaj silinsin mi?`;
  if (btnHerkesten) {
    if (hepsiBenimVeYeni) btnHerkesten.classList.remove("gizli");
    else btnHerkesten.classList.add("gizli");
  }
  if (modal) modal.classList.remove("gizli");

  const secim = await new Promise(resolve => { _bekleyenSilSecimCoz = resolve; });
  if (!secim || secim === "vazgec") return;
  const tur = secim;

  for (const m of liste) {
    try {
      const res = await fetch("/api/mesaj_sil", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: m.id, oda_kodu: aktifOda, kadi: aktifKul.kadi, tur: tur })
      });
      const d = await res.json();
      if (d.ok) {
        silinenIdKaydet(m.id);
        const el = document.getElementById(`msg-${m.id}`);
        if (el) el.remove();
      }
    } catch (e) {}
  }
  cokluSecimKapat();
}

function mesajCiz(m) {
  if (bendenSilinenIdler.has(Number(m.id))) return;
  mesajHafizaMap[m.id] = m;
  const kutu = document.getElementById("mesajlar");
  if (document.getElementById(`msg-${m.id}`)) return;
  const benim = m.kadi === aktifKul.kadi;
    let ekHtml = "";
    if (m.dosya_yolu) {
    const resimMi = /\.(jpg|jpeg|png|gif|webp)$/i.test(m.dosya_yolu);
    const sesMi = /\.(webm|m4a|mp3|ogg|wav)$/i.test(m.dosya_yolu);
    const apkMi = /\.apk$/i.test(m.dosya_yolu) || /\.apk$/i.test(m.dosya_adi || "");
    if (resimMi) {
      ekHtml = `<a href="${m.dosya_yolu}" target="_blank"><img src="${m.dosya_yolu}"></a>`;
    } else if (sesMi) {
      ekHtml = `<div style="margin-top:6px;"><audio controls preload="metadata" src="${m.dosya_yolu}" style="max-width:230px; height:38px;"></audio></div>`;
    } else if (apkMi) {
      const tamUrl = window.location.origin + m.dosya_yolu;
      const androidMi = /Android/i.test(navigator.userAgent || "");
      const hedefHref = androidMi
        ? `intent://${window.location.host}${m.dosya_yolu}#Intent;scheme=https;package=com.android.chrome;end`
        : tamUrl;
      ekHtml = `<div style="margin-top:6px;"><a href="${hedefHref}" download="${m.dosya_adi || 'Postaci_HaSeHa.apk'}" style="display:inline-block; background:#00897b; color:#fff; padding:9px 12px; border-radius:8px; text-decoration:none; font-weight:bold;">📲 ${m.dosya_adi || 'Uygulama Paketi'} (İndir ve Kur)</a></div>`;
    } else {
      ekHtml = `<div style="margin-top:5px;"><a href="${m.dosya_yolu}" target="_blank">📎 ${m.dosya_adi}</a></div>`;
    }
  }
  let icerikHtml = (m.icerik || "").replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" style="color:#0057b8; text-decoration:underline; font-weight:bold;">$1</a>');
  if ((m.icerik || "").startsWith("CANLI_KONUM:")) {
    const link = m.icerik.replace("CANLI_KONUM:", "").trim();
    icerikHtml = `<a href="${link}" target="_blank" style="display:block; background:#ffebee; border:1.5px solid #ef5350; border-radius:10px; padding:10px; color:#b71c1c; text-decoration:none; font-weight:bold;">🔴 Canli Konum Paylasildi<br><span style="font-size:12px; color:#1565c0; text-decoration:underline;">📍 Haritalar Uygulamasinda Acmak Icin Dokunun</span></a>`;
  }

  let tikHtml = "";
  if (benim) {
    const dur = m.durum || "gonderildi";
    const tikSembol = dur === "gonderildi" ? "✓" : "✓✓";
    const tikRenk = dur === "okundu" ? "#1b9e3e" : "#111111";
    tikHtml = `<span id="tik-${m.id}" style="font-weight:bold; font-size:12px; color:${tikRenk}; margin-left:6px;">${tikSembol}</span>`;
  }
  const satir = document.createElement("div");
  satir.id = `msg-${m.id}`;
  satir.dataset.msgId = m.id;
  satir.className = `mesaj-satir ${benim ? 'ben-satir' : ''}`;

  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.id = `cb-msg-${m.id}`;
  cb.className = "mesaj-secim-kutusu";
  cb.onchange = () => cokluMesajSecimDegistir(m.id, cb.checked);

  const sarmal = document.createElement("div");
  sarmal.className = "balon-sarmal";

  const div = document.createElement("div");
  div.id = `balon-${m.id}`;
  div.className = `balon ${benim ? 'ben' : ''}`;
  div.style.userSelect = "none";
  div.innerHTML = `<div class="kim">${m.etiket}</div><div>${icerikHtml}</div>${ekHtml}<div class="alt"><span>${m.tarih}</span>${tikHtml}</div>`;

      const altTepkiSatir = document.createElement("div");
    altTepkiSatir.style.cssText = `display:flex; align-items:center; gap:6px; margin-top:3px; justify-content:${benim ? "flex-end" : "flex-start"};`;

    const tepkiKutu = document.createElement("div");
    tepkiKutu.id = `tepki-${m.id}`;
    tepkiKutu.className = "tepki-rozet-kutu";

    const emojiTetikBtn = document.createElement("button");
    emojiTetikBtn.type = "button";
    emojiTetikBtn.textContent = "😊";
    emojiTetikBtn.title = "Emoji tepkisi ekle";
    emojiTetikBtn.style.cssText = "width:auto; min-width:unset; margin:0; padding:1px 6px; font-size:13px; line-height:1.3; background:rgba(255,255,255,0.88); color:#54656f; border:1px solid #d9e1e6; border-radius:12px; cursor:pointer; box-shadow:0 1px 2px rgba(0,0,0,0.06);";
    emojiTetikBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const guncelM = mesajHafizaMap[m.id] || m;
        seciliMesajObj = guncelM;
        const bar = document.getElementById("emoji-tepki-bar");
        if (!bar) return;
        bar.classList.remove("gizli");
        const rect = div.getBoundingClientRect();
        const barYukseklik = 48;
        let hedefTop = (rect.top > 115) ? (rect.top - barYukseklik - 8) : (rect.bottom + 8);
        if (hedefTop + barYukseklik > window.innerHeight - 70) {
            hedefTop = Math.max(62, rect.top - barYukseklik - 8);
        }
        bar.style.top = `${hedefTop}px`;
        if (guncelM.kadi === aktifKul.kadi) {
            bar.style.right = "14px";
            bar.style.left = "auto";
        } else {
            bar.style.left = "14px";
            bar.style.right = "auto";
        }
    });

    altTepkiSatir.appendChild(tepkiKutu);
    altTepkiSatir.appendChild(emojiTetikBtn);

    div.addEventListener("click", (e) => {
        if (cokluSecimModu) {
            e.preventDefault();
            e.stopPropagation();
            cokluMesajSecimDegistir(m.id);
        }
    });
    div.addEventListener("touchstart", () => {
        if (cokluSecimModu) return;
        basiliTutZamanlayici = setTimeout(() => mesajSecimVeEmojiAc(m, div), 650);
    }, { passive: true });
    div.addEventListener("touchend", () => clearTimeout(basiliTutZamanlayici));
    div.addEventListener("touchmove", () => clearTimeout(basiliTutZamanlayici));
    div.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        if (cokluSecimModu) {
            cokluMesajSecimDegistir(m.id);
        } else {
            mesajSecimVeEmojiAc(m, div);
        }
    });

    sarmal.appendChild(div);
    sarmal.appendChild(altTepkiSatir);
    satir.appendChild(cb);
    satir.appendChild(sarmal);
    kutu.appendChild(satir);

  tepkiRozetGuncelle(m.id, m.tepkiler || []);
  kutu.scrollTop = kutu.scrollHeight;
}

function mesajGonder() {
  const inp = document.getElementById("mesaj-input");
  const metin = inp.value.trim();
  if (!metin) return;
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({tip: "mesaj", oda_kodu: aktifOda, kadi: aktifKul.kadi, etiket: etiket, icerik: metin, dosya_adi: "", dosya_yolu: ""}));
    inp.value = "";
  } else {
    wsBaglan();
    alert("Baglanti yenileniyor, lutfen 2 saniye sonra tekrar deneyin.");
  }
}

async function dosyaGonder(inputId) {
  const inp = document.getElementById(inputId);
  const dosya = inp?.files?.[0];
  if (!dosya) return;
  const modal = document.getElementById("modal-ayar");
  const icerikKutu = document.getElementById("ayar-alt-pencere-icerik");
  if (!modal || !icerikKutu) return;
  const resimMi = dosya.type.startsWith("image/");
  const onizleme = resimMi ? `<img src="${URL.createObjectURL(dosya)}" style="max-height:180px; max-width:100%; border-radius:8px; margin-bottom:10px; object-fit:contain;">` : `<div style="padding:14px; background:#f0f2f5; border-radius:8px; margin-bottom:10px;">📄 <b>${dosya.name}</b></div>`;
  modal.classList.remove("gizli");
  icerikKutu.innerHTML = `<div style="text-align:center;">${onizleme}</div>
    <input type="text" id="medya-aciklama-inp" placeholder="Açıklama veya bilgi yazın (isteğe bağlı)..." style="margin-bottom:10px;">
    <div style="display:flex; gap:8px;">
      <button class="ikincil" onclick="document.getElementById('${inputId}').value=''; ayarModalKapat();">İptal</button>
      <button onclick="medyaAciklamaIleGonder('${inputId}')">Gönder ➤</button>
    </div>`;
}

async function medyaAciklamaIleGonder(inputId) {
  const inp = document.getElementById(inputId);
  const dosya = inp?.files?.[0];
  const aciklama = (document.getElementById("medya-aciklama-inp")?.value || "").trim();
  ayarModalKapat();
  if (!dosya) return;
  const fd = new FormData();
  fd.append("dosya", dosya);
  const res = await fetch("/api/dosya_yukle", { method: "POST", body: fd });
  const d = await res.json();
  inp.value = "";
  if (!d.ok) return alert(d.mesaj);
  const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ tip: "mesaj", oda_kodu: aktifOda, kadi: aktifKul.kadi, etiket: etiket, icerik: aciklama, dosya_adi: d.dosya_adi, dosya_yolu: d.dosya_yolu }));
    }
}

(function anaSayfaModernListeBaslat() {
    function _tarihKisaFormat(hamTarih) {
        if (!hamTarih) return "";
        const parca = String(hamTarih).trim().split(/\s+/);
        if (parca.length < 2) return hamTarih;
        const gunAyYil = parca[0];
        const saat = parca[1].slice(0, 5);
        const simdi = new Date();
        const bugunStr = String(simdi.getDate()).padStart(2, "0") + "." + String(simdi.getMonth() + 1).padStart(2, "0") + "." + String(simdi.getFullYear());
        const dun = new Date(simdi.getTime() - 86400000);
        const dunStr = String(dun.getDate()).padStart(2, "0") + "." + String(dun.getMonth() + 1).padStart(2, "0") + "." + String(dun.getFullYear());
        if (gunAyYil === bugunStr) return saat;
        if (gunAyYil === dunStr) return "Dün";
        const gParca = gunAyYil.split(".");
        return gParca.length === 3 ? `${gParca[0]}.${gParca[1]}.${gParca[2].slice(-2)}` : gunAyYil;
    }

    function _tikHtmlGetir(odaObj) {
        if (!odaObj || !odaObj.son_mesaj) return "";
        const durum = (odaObj.son_durum || "iletildi").toLowerCase();
        if (durum === "okundu") return `<span style="color:#00a8fc; font-weight:bold; margin-right:5px; font-size:13px; flex-shrink:0;">✓✓</span>`;
        if (durum === "gonderildi") return `<span style="color:#8696a0; font-weight:bold; margin-right:5px; font-size:13px; flex-shrink:0;">✓</span>`;
        return `<span style="color:#00a8fc; font-weight:bold; margin-right:5px; font-size:13px; flex-shrink:0;">✓✓</span>`;
    }

    function _kisiFotoBul(karsiKadi, baslikAd) {
        const rehberKayit = (typeof rehberKisileri !== "undefined" && Array.isArray(rehberKisileri))
            ? rehberKisileri.find(r => (r.kadi && r.kadi === karsiKadi) || (r.rehber_ad && r.rehber_ad === baslikAd))
            : null;
        const kisiKayit = (typeof tumVeri !== "undefined" && tumVeri && Array.isArray(tumVeri.kisiler))
            ? tumVeri.kisiler.find(k => k.kadi === karsiKadi)
            : null;
        return (rehberKayit && (rehberKayit.foto || rehberKayit.profil_foto || rehberKayit.avatar))
            || (kisiKayit && (kisiKayit.foto || kisiKayit.profil_foto || kisiKayit.avatar))
            || localStorage.getItem("haseha_foto_" + karsiKadi)
            || "";
    }

    function _kisiCevrimIciMi(karsiKadi) {
        if (!karsiKadi || typeof tumVeri === "undefined" || !tumVeri) return false;
        const hedef = karsiKadi.toLowerCase();
        const aktifler = Array.isArray(tumVeri.aktif_kullanicilar) ? tumVeri.aktif_kullanicilar.map(u => String(u).toLowerCase()) : [];
        if (aktifler.includes(hedef)) return true;
        const kisi = Array.isArray(tumVeri.kisiler) ? tumVeri.kisiler.find(k => (k.kadi || "").toLowerCase() === hedef) : null;
        return Boolean(kisi && (kisi.cevrimici || kisi.aktif));
    }

    function anaListeGorunumGuncelle() {
        const alan = document.getElementById("liste-alani");
        if (!alan || typeof tumVeri === "undefined" || !tumVeri) return;
        const gizliSet = (typeof gizliSohbetKisileriGetir === "function") ? gizliSohbetKisileriGetir() : new Set();
        const odaMap = new Map((tumVeri.odalar || []).map(o => [o.oda_kodu, o]));

        alan.querySelectorAll(".oge").forEach(satir => {
            const oc = satir.getAttribute("onclick") || "";
            const m = oc.match(/odayaGir\(\s*'([^']+)'\s*,\s*'([^']*)'/);
            if (!m) return;
            const odaKodu = m[1];
            const hamAd = m[2];
            const benim = (aktifKul && aktifKul.kadi) ? aktifKul.kadi.toLowerCase() : "";
            const karsiKadi = odaKodu.startsWith("ozel_")
                ? (odaKodu.replace("ozel_", "").split("_").find(p => p.toLowerCase() !== benim) || "")
                : "";

            if (karsiKadi && gizliSet.has(karsiKadi)) {
                satir.style.display = "none";
                return;
            }

            const odaBilgi = odaMap.get(odaKodu) || {};
            const cevrimIci = karsiKadi ? _kisiCevrimIciMi(karsiKadi) : false;
            const imza = `${odaBilgi.son_mesaj || ""}|${odaBilgi.son_tarih || ""}|${odaBilgi.son_durum || ""}|${cevrimIci ? 1 : 0}`;
            if (satir.dataset.modernImza === imza) return;

            const temizAd = (typeof rehberIsmiGetir === "function" ? rehberIsmiGetir(odaKodu, hamAd) : hamAd).replace(/^👤\s*/, "").trim();
            const fotoUrl = karsiKadi ? _kisiFotoBul(karsiKadi, temizAd) : "";
            const basHarf = (temizAd || "?").charAt(0).toUpperCase();
            const icAvatarHtml = fotoUrl
                ? `<img src="${fotoUrl}" alt="${temizAd}" style="width:46px; height:46px; border-radius:50%; object-fit:cover; border:1px solid #e0e6ea;">`
                : `<div style="width:46px; height:46px; border-radius:50%; background:${odaKodu.startsWith("ozel_") ? "#d9f2fa" : "#e2f7cb"}; color:${odaKodu.startsWith("ozel_") ? "#0088cc" : "#075e54"}; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:18px;">${odaKodu.startsWith("ozel_") ? basHarf : "👥"}</div>`;
            const yesilNoktaHtml = cevrimIci
                ? `<span title="Çevrim içi" style="position:absolute; right:1px; bottom:1px; width:12px; height:12px; border-radius:50%; background:#25d366; border:2px solid #ffffff; box-shadow:0 0 2px rgba(0,0,0,0.25);"></span>`
                : "";
            const avatarHtml = `<div style="position:relative; width:46px; height:46px; flex-shrink:0;">${icAvatarHtml}${yesilNoktaHtml}</div>`;

            const tikHtml = _tikHtmlGetir(odaBilgi);
            const alintiMetin = odaBilgi.son_mesaj
                ? odaBilgi.son_mesaj.replace(/</g, "&lt;").replace(/>/g, "&gt;")
                : `<span style="font-style:italic; color:#9aa6ae;">Henüz mesaj yok</span>`;
            const tarihKisa = _tarihKisaFormat(odaBilgi.son_tarih);

            satir.dataset.modernImza = imza;
            satir.style.cssText = "display:flex; align-items:center; gap:12px; padding:10px 14px; border-bottom:1px solid #f0f2f5; background:#fff; cursor:pointer;";
            satir.innerHTML = `
                ${avatarHtml}
                <div style="flex:1; min-width:0;">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:3px;">
                        <span style="font-weight:600; font-size:15px; color:#111b21; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${temizAd}</span>
                        <span style="font-size:12px; color:#667781; flex-shrink:0;">${tarihKisa}</span>
                    </div>
                    <div style="font-size:13px; color:#667781; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:flex; align-items:center;">
                        ${tikHtml}<span style="overflow:hidden; text-overflow:ellipsis;">${alintiMetin}</span>
                    </div>
                </div>
            `;
        });
    }

    const gozlemci = new MutationObserver(() => anaListeGorunumGuncelle());
    window.addEventListener("DOMContentLoaded", () => {
        const alan = document.getElementById("liste-alani");
        if (alan) gozlemci.observe(alan, { childList: true });
        setTimeout(anaListeGorunumGuncelle, 400);
    });
    setInterval(anaListeGorunumGuncelle, 1200);
})();

(function bildirimVeSesYoneticisiBaslat() {
    const _sonBilinenSonMesajMap = new Map();
    let _ilkYuklemeTamam = false;
    let _sonBenimGonderimTs = 0;

    function _acikOdaGorunurMu(hedefOda) {
        if (document.visibilityState === "hidden") return false;
        const sohbetAlan = document.getElementById("sohbet-alani");
        if (!sohbetAlan || sohbetAlan.classList.contains("gizli")) return false;
        if (typeof aktifOda === "undefined" || !aktifOda) return false;
        if (!hedefOda) return true;
        return String(aktifOda) === String(hedefOda);
    }

    function _sunucuyaAktifOdaBildir(zorlaOda) {
        if (typeof aktifKul === "undefined" || !aktifKul || !aktifKul.kadi) return;
        const oda = (zorlaOda !== undefined)
            ? zorlaOda
            : (_acikOdaGorunurMu() ? String(aktifOda) : "");
        fetch("/api/aktif_oda_bildir", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ kadi: aktifKul.kadi, oda_kodu: oda })
        }).catch(() => {});
    }

    // Odaya girildiginde ve odadan cikildiginda sunucuya aninda bildir
    if (typeof window.odayaGir === "function") {
        const _orjOdayaGir = window.odayaGir;
        window.odayaGir = async function(kod) {
            _sunucuyaAktifOdaBildir(String(kod || ""));
            if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
            return _orjOdayaGir.apply(this, arguments);
        };
    }
    if (typeof window.listeyeDon === "function") {
        const _orjListeyeDon = window.listeyeDon;
        window.listeyeDon = function() {
            _sunucuyaAktifOdaBildir("");
            return _orjListeyeDon.apply(this, arguments);
        };
    }

    // Bildirime tiklanip uygulama acildiginda/odaklandiginda sesi durdur ve aktif odayi guncelle
    window.addEventListener("focus", () => {
        if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
        _sunucuyaAktifOdaBildir();
    });
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
            if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
            _sunucuyaAktifOdaBildir();
        } else {
            _sunucuyaAktifOdaBildir("");
        }
    });
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.addEventListener("message", (ev) => {
            if (ev && ev.data && (ev.data.tip === "BILDIRIM_TIKLANDI" || ev.data.tip === "bildirim_tiklandi")) {
                if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
            }
        });
    }

    // Kendi mesaj gonderimimizi takip et (kendi mesajimizda asla ses calmasin)
    document.addEventListener("click", (e) => {
        if (e.target.closest("#ikon-sag-gonder") || e.target.closest("#btn-gonder")) {
            _sonBenimGonderimTs = Date.now();
        }
    }, true);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && document.activeElement && document.activeElement.id === "mesaj-input") {
            _sonBenimGonderimTs = Date.now();
        }
    }, true);

    // Tarayici Notification ve ServiceWorker showNotification acik odada engelle
    if (typeof window.Notification === "function") {
        const OrjNotification = window.Notification;
        const SarmalNotification = function(baslik, secenekler) {
            if (_acikOdaGorunurMu()) {
                return { close: () => {}, onclick: null };
            }
            const bildirim = new OrjNotification(baslik, secenekler);
            bildirim.onclick = function() {
                if (typeof bildirimSesiDurdur === "function") bildirimSesiDurdur();
                window.focus();
                bildirim.close();
            };
            return bildirim;
        };
        SarmalNotification.permission = OrjNotification.permission;
        SarmalNotification.requestPermission = OrjNotification.requestPermission.bind(OrjNotification);
        window.Notification = SarmalNotification;
    }

    if ("serviceWorker" in navigator && window.ServiceWorkerRegistration && ServiceWorkerRegistration.prototype.showNotification) {
        const _orjShowNotif = ServiceWorkerRegistration.prototype.showNotification;
        ServiceWorkerRegistration.prototype.showNotification = function(baslik, secenekler) {
            if (_acikOdaGorunurMu()) {
                return Promise.resolve();
            }
            return _orjShowNotif.call(this, baslik, secenekler);
        };
    }

    function _yeniMesajSesKontrol() {
        if (typeof tumVeri === "undefined" || !tumVeri || !Array.isArray(tumVeri.odalar)) return;
        const benim = (typeof aktifKul !== "undefined" && aktifKul && aktifKul.kadi) ? aktifKul.kadi.toLowerCase() : "";
        let yeniGelenVar = false;
        let sonGonderen = "";

        tumVeri.odalar.forEach(o => {
            const imza = `${o.son_tarih || ""}|${o.son_mesaj || ""}`;
            if (!_sonBilinenSonMesajMap.has(o.oda_kodu)) {
                _sonBilinenSonMesajMap.set(o.oda_kodu, imza);
                return;
            }
            const eskiImza = _sonBilinenSonMesajMap.get(o.oda_kodu);
            if (imza && imza !== eskiImza) {
                _sonBilinenSonMesajMap.set(o.oda_kodu, imza);
                const gonderen = (o.son_gonderen || "").toLowerCase();
                const benimGonderimimMi = (benim && gonderen === benim) || (Date.now() - _sonBenimGonderimTs < 5000);
                // Odaya girdikten sonra ve oda acik oldugu surece ASLA ses calmasin
                const herhangiBirOdaAcik = _acikOdaGorunurMu();
                if (_ilkYuklemeTamam && o.son_mesaj && !benimGonderimimMi && !herhangiBirOdaAcik) {
                    yeniGelenVar = true;
                    sonGonderen = gonderen;
                }
            }
        });

        _ilkYuklemeTamam = true;
        if (yeniGelenVar && typeof window.seciliBildirimSesiCal === "function") {
            window.seciliBildirimSesiCal(sonGonderen);
        }
    }

    const _orjMesajCiz = window.mesajCiz;
    if (typeof _orjMesajCiz === "function") {
        window.mesajCiz = function(m) {
            const oncekiEl = m && m.id ? document.getElementById(`msg-${m.id}`) : null;
            if (m && m.kadi && typeof aktifKul !== "undefined" && aktifKul && m.kadi === aktifKul.kadi) {
                _sonBenimGonderimTs = Date.now();
            }
            _orjMesajCiz.apply(this, arguments);
            // Odaya girdikten sonra ve oda acik oldugu surece ASLA bildirim sesi calmasin
            if (!oncekiEl && m && m.kadi && typeof aktifKul !== "undefined" && aktifKul && m.kadi !== aktifKul.kadi) {
                const fark = m.olusturma_ts ? (Date.now() - Number(m.olusturma_ts)) : 0;
                if ((!m.olusturma_ts || fark < 15000) && !_acikOdaGorunurMu()) {
                    if (typeof window.seciliBildirimSesiCal === "function") {
                        window.seciliBildirimSesiCal(m.kadi);
                    }
                }
            }
        };
    }
    // Sadece index.html icindeki dahili bildirim sesi fonksiyonu varsa oda acikken sustur (ayarlar testine dokunma)
    if (typeof window.bildirimSesiCal === "function") {
        const _orjDahiliSes = window.bildirimSesiCal;
        window.bildirimSesiCal = function() {
            if (_acikOdaGorunurMu()) return;
            if (typeof window.seciliBildirimSesiCal === "function") {
                return window.seciliBildirimSesiCal();
            }
            return _orjDahiliSes.apply(this, arguments);
        };
    }

    setInterval(() => {
        _sunucuyaAktifOdaBildir();
        if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
            const suAnAcikOda = _acikOdaGorunurMu() ? String(aktifOda) : "";
            navigator.serviceWorker.controller.postMessage({ tip: "AKTIF_ODA_DURUM", oda: suAnAcikOda });
        }
    }, 2000);

    setInterval(_yeniMesajSesKontrol, 1500);
})();
// Sohbet odasında dosya ekleme ve sağ üst üç nokta menülerinin boş alana tıklanınca kapanması
(function acilirMenulerDisTiklamaKapat() {
  function menuleriKapat(e) {
    const hedef = e.target;
    if (!hedef) return;

    const acikMenuler = [
      document.getElementById("ek-menu"),
      document.getElementById("dosya-menu"),
      document.getElementById("oda-menu"),
      document.getElementById("sohbet-menu"),
      document.getElementById("menu-oda-secenekleri")
    ].filter(Boolean);

    acikMenuler.forEach(menu => {
      if (menu.classList.contains("gizli") || menu.style.display === "none") return;
      if (menu.contains(hedef)) return;
      const tetikBtn = hedef.closest("button, [onclick]");
      if (tetikBtn) {
        const olay = (tetikBtn.getAttribute("onclick") || "") + " " + (tetikBtn.id || "");
        if (/ek|dosya|menu|secenek|ucnokta|sohbet/i.test(olay)) return;
      }
      menu.classList.add("gizli");
      if (menu.style.display && menu.style.display !== "none") {
        menu.style.display = "none";
      }
    });
  }

  document.addEventListener("click", menuleriKapat, true);
  document.addEventListener("touchstart", menuleriKapat, { capture: true, passive: true });
})();
