let aktifKameraYon = "user";
let _cevaplaniyor = false;
async function medyaHazirla(tur) {
  if (yerelAkis) {
    const canliMi = yerelAkis.getTracks().some(t => t.readyState === "live");
    if (canliMi) return yerelAkis;
    try { yerelAkis.getTracks().forEach(t => t.stop()); } catch (e) {}
    yerelAkis = null;
  }
  yerelAkis = await navigator.mediaDevices.getUserMedia({
    audio: true,
    video: tur === "goruntulu" ? { facingMode: aktifKameraYon } : false
  });
  const yerelVid = document.getElementById("yerel-video");
  if (yerelVid) {
    yerelVid.srcObject = yerelAkis;
    yerelVid.style.transform = aktifKameraYon === "user" ? "scaleX(-1)" : "none";
    yerelVid.parentElement.style.display = tur === "goruntulu" ? "block" : "none";
  }
  document.getElementById("btn-kamera").style.display = tur === "goruntulu" ? "inline-block" : "none";
  const btnCevir = document.getElementById("btn-kamera-cevir");
  if (btnCevir) btnCevir.style.display = tur === "goruntulu" ? "inline-block" : "none";
  return yerelAkis;
}

  function aramaGecmisiKaydet(odaKodu, ad, tur, yon) {
    try {
      const gecmis = JSON.parse(localStorage.getItem("haseha_arama_gecmisi") || "[]");
      const simdi = new Date();
      const tarihStr = simdi.toLocaleDateString("tr-TR") + " " + simdi.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) + " • " + yon;
      const gosterimAd = odaKodu ? rehberIsmiGetir(odaKodu, ad || "Sohbet") : (ad || "Sohbet");
      gecmis.unshift({
        oda_kodu: odaKodu || "",
        ad: gosterimAd,
        tur: tur || "sesli",
        tarih: tarihStr
      });
      if (gecmis.length > 50) gecmis.length = 50;
      localStorage.setItem("haseha_arama_gecmisi", JSON.stringify(gecmis));
    } catch (e) {}
  }

let _calmaSesTimer = null;
let _ulasilamadiTimer = null;
let _gorusmeAktifMi = false;
let _telefonAudioCtx = null;
let _calmaWavAudio = null;
let _calmaWavUrl = null;

function _getTelefonAudioCtx() {
  try {
    if (!_telefonAudioCtx || _telefonAudioCtx.state === "closed") {
      _telefonAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (_telefonAudioCtx.state === "suspended") {
      _telefonAudioCtx.resume().catch(() => {});
    }
    return _telefonAudioCtx;
  } catch (e) { return null; }
}

function _olusturCalmaWavUrl() {
  if (_calmaWavUrl) return _calmaWavUrl;
  const sampleRate = 16000;
  const durationSec = 3.6;
  const numSamples = Math.floor(sampleRate * durationSec);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let env = 0;
    if (t < 1.2) {
      env = 1.0;
      if (t < 0.03) env = t / 0.03;
      else if (t > 1.15) env = (1.2 - t) / 0.05;
    }
    const wave = 0.5 * (Math.sin(2 * Math.PI * 425 * t) + Math.sin(2 * Math.PI * 450 * t));
    const sample = Math.max(-1, Math.min(1, wave * env * 0.95));
    view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
  }
  const blob = new Blob([buffer], { type: "audio/wav" });
  _calmaWavUrl = URL.createObjectURL(blob);
  return _calmaWavUrl;
}

function calmaSesiDurdur() {
  if (_calmaSesTimer) { clearInterval(_calmaSesTimer); _calmaSesTimer = null; }
  if (_ulasilamadiTimer) { clearTimeout(_ulasilamadiTimer); _ulasilamadiTimer = null; }
  if (_calmaWavAudio) {
    try {
      _calmaWavAudio.pause();
      _calmaWavAudio.currentTime = 0;
    } catch (e) {}
  }
}

function calmaSesiBaslat() {
  calmaSesiDurdur();
  try {
    const url = _olusturCalmaWavUrl();
    if (!_calmaWavAudio) {
      _calmaWavAudio = new Audio(url);
      _calmaWavAudio.loop = true;
      _calmaWavAudio.preload = "auto";
    }
    _calmaWavAudio.volume = 1.0;
    _calmaWavAudio.currentTime = 0;
    _calmaWavAudio.play().catch(() => {
      const ciftTonCal = () => {
        const ctx = _getTelefonAudioCtx();
        if (!ctx) return;
        try {
          const simdi = ctx.currentTime;
          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.001, simdi);
          gain.gain.linearRampToValueAtTime(0.65, simdi + 0.03);
          gain.gain.setValueAtTime(0.65, simdi + 1.15);
          gain.gain.linearRampToValueAtTime(0.001, simdi + 1.20);
          gain.connect(ctx.destination);
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          osc1.type = "sine";
          osc2.type = "sine";
          osc1.frequency.setValueAtTime(425, simdi);
          osc2.frequency.setValueAtTime(450, simdi);
          osc1.connect(gain);
          osc2.connect(gain);
          osc1.start(simdi);
          osc2.start(simdi);
          osc1.stop(simdi + 1.22);
          osc2.stop(simdi + 1.22);
        } catch (e) {}
      };
      ciftTonCal();
      _calmaSesTimer = setInterval(ciftTonCal, 3600);
    });
  } catch (e) {}
}

function mesgulSesiCal() {
  calmaSesiDurdur();
  const ctx = _getTelefonAudioCtx();
  if (!ctx) return;
  try {
    [0, 0.5, 1.0].forEach(bas => {
      const t = ctx.currentTime + bas;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.55, t + 0.02);
      gain.gain.setValueAtTime(0.55, t + 0.24);
      gain.gain.linearRampToValueAtTime(0.001, t + 0.28);
      gain.connect(ctx.destination);

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(425, t);
      osc.connect(gain);
      osc.start(t);
      osc.stop(t + 0.30);
    });
  } catch (e) {}
}

async function aramaBaslat(tur) {
  if (!aktifOda) return;
  _getTelefonAudioCtx();
  try {
    _gorusmeAktifMi = false;
    _cevaplaniyor = false;
    aktifAramaTur = tur;
    aktifAramaId = "cagri_" + Date.now();
    await medyaHazirla(tur);
    const hedefAd = document.getElementById("sohbet-baslik").innerText || aktifOda;
    aramaGecmisiKaydet(aktifOda, hedefAd, tur, "📤 Giden Arama");
    document.getElementById("gorusme-baslik").innerText = (tur === "goruntulu" ? "📹 Goruntulu Arama" : "📞 Sesli Arama") + " - Araniyor...";
    document.getElementById("modal-aktif-gorusme").classList.remove("gizli");
    calmaSesiBaslat();
    _ulasilamadiTimer = setTimeout(() => {
      if (!_gorusmeAktifMi && aktifAramaId) {
        calmaSesiDurdur();
        alert("Ulasilamadi");
        gorusmeyiBitir(true);
      }
    }, 30000);
    const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
    ws.send(JSON.stringify({
      tip: "arama_istegi", cagri_id: aktifAramaId, oda_kodu: aktifOda, tur: tur,
      arayan_kadi: aktifKul.kadi, arayan_etiket: etiket, hedef_kadi: ""
    }));
  } catch (e) {
    calmaSesiDurdur();
    alert("Mikrofon veya kamera izni verilmedi: " + e.message);
  }
}

async function aramayiCevapla() {
  zilSesiDurdur();
  document.getElementById("modal-gelen-arama").classList.add("gizli");
  if (!bekleyenArama) return;
  const veri = bekleyenArama;
  bekleyenArama = null;
  _cevaplaniyor = true;
  try {
    aktifAramaTur = veri.tur || "goruntulu";
    aktifAramaId = veri.cagri_id || ("cagri_" + Date.now());
    const hedefOda = veri.oda_kodu || aktifOda;
    const arayanAd = veri.arayan_etiket || veri.arayan_kadi;
    aramaGecmisiKaydet(hedefOda, arayanAd, aktifAramaTur, "📥 Gelen Arama");
        if (hedefOda) {
      aktifOda = hedefOda;
      document.getElementById("ana-ekran")?.classList.add("gizli");
      document.getElementById("sohbet-alani")?.classList.remove("gizli");
      const baslikEl = document.getElementById("sohbet-baslik");
      if (baslikEl) baslikEl.innerText = arayanAd;
      if (typeof odaAc === "function") {
        try { odaAc(hedefOda, arayanAd); } catch (e) {}
      }
    }
    if (ws && ws.readyState === WebSocket.OPEN && aktifOda) {
      ws.send(JSON.stringify({ tip: "katil", oda_kodu: aktifOda }));
    }
    try {
      await medyaHazirla(aktifAramaTur);
    } catch (medyaErr) {
      if (aktifAramaTur === "goruntulu") {
        aktifAramaTur = "sesli";
        await medyaHazirla("sesli");
      } else {
        throw medyaErr;
      }
    }
    _gorusmeAktifMi = true;
    document.getElementById("gorusme-baslik").innerText = (aktifAramaTur === "goruntulu" ? "📹 Goruntulu Gorusme" : "📞 Sesli Gorusme");
    document.getElementById("modal-aktif-gorusme").classList.remove("gizli");
    const etiket = aktifKul.unvan ? `${aktifKul.gorunen_ad} (${aktifKul.unvan})` : aktifKul.gorunen_ad;
    ws.send(JSON.stringify({
      tip: "arama_kabul", cagri_id: aktifAramaId, oda_kodu: aktifOda, tur: aktifAramaTur,
      kabul_eden_kadi: aktifKul.kadi, kabul_eden_etiket: etiket, hedef_kadi: veri.arayan_kadi
    }));
  } catch (e) {
    alert("Kamera/Mikrofon acilamadi: " + e.message);
  } finally {
    _cevaplaniyor = false;
  }
}

function aramayiReddet() {
    zilSesiDurdur();
    document.getElementById("modal-gelen-arama").classList.add("gizli");
    if (!bekleyenArama) return;
    aramaGecmisiKaydet(bekleyenArama.oda_kodu || aktifOda, bekleyenArama.arayan_etiket || bekleyenArama.arayan_kadi, bekleyenArama.tur || "sesli", "❌ Reddedilen Arama");
    ws.send(JSON.stringify({
      tip: "arama_red", cagri_id: bekleyenArama.cagri_id, oda_kodu: bekleyenArama.oda_kodu || aktifOda,
      reddeden_etiket: aktifKul.gorunen_ad, hedef_kadi: bekleyenArama.arayan_kadi
    }));
    bekleyenArama = null;
  }

function peerOlustur(karsiKadi, karsiEtiket) {
  if (peerMap[karsiKadi]) {
    const eski = peerMap[karsiKadi];
    if (eski.signalingState !== "closed" && eski.connectionState !== "closed" && eski.iceConnectionState !== "closed") {
      return eski;
    }
    try { eski.close(); } catch (e) {}
    delete peerMap[karsiKadi];
  }
  const pc = new RTCPeerConnection(rtcAyar);

  peerMap[karsiKadi] = pc;
  if (yerelAkis) yerelAkis.getTracks().forEach(track => pc.addTrack(track, yerelAkis));

  pc.onicecandidate = (e) => {
    if (e.candidate && ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        tip: "webrtc_ice", cagri_id: aktifAramaId, oda_kodu: aktifOda,
        gonderen_kadi: aktifKul.kadi, hedef_kadi: karsiKadi, aday: e.candidate
      }));
    }
  };

  pc.ontrack = (e) => {
    zilSesiDurdur();
    const uzakAkis = e.streams[0];
    if (aktifAramaTur === "goruntulu") {
      let kutu = document.getElementById(`vid-kutu-${karsiKadi}`);
      if (!kutu) {
        kutu = document.createElement("div");
        kutu.id = `vid-kutu-${karsiKadi}`;
        kutu.className = "video-kart";
        kutu.ondblclick = function() { videoOdakDegistir(this); };
        kutu.style.cssText = "position:relative; background:#222; border-radius:12px; overflow:hidden;";
        kutu.innerHTML = `<video id="vid-${karsiKadi}" autoplay playsinline style="width:100%; height:100%; object-fit:cover;"></video><div style="position:absolute; bottom:6px; left:8px; background:rgba(0,0,0,0.6); padding:2px 8px; border-radius:6px; font-size:12px;">${karsiEtiket || karsiKadi}</div>`;
        document.getElementById("video-izgara").appendChild(kutu);
      }
      const v = document.getElementById(`vid-${karsiKadi}`);
      if (v) {
        v.srcObject = uzakAkis;
        v.muted = false;
        v.play().catch(() => {});
      }
    } else {
      let kutu = document.getElementById(`ses-kutu-${karsiKadi}`);
      if (!kutu) {
        kutu = document.createElement("div");
        kutu.id = `ses-kutu-${karsiKadi}`;
        kutu.style.cssText = "background:#1e272e; border:1px solid #00897b; border-radius:14px; padding:24px; text-align:center; margin:auto; width:90%;";
        kutu.innerHTML = `<div style="font-size:38px; margin-bottom:8px;">📞</div><div style="font-weight:bold; font-size:16px;">${karsiEtiket || karsiKadi}</div><div style="font-size:12px; color:#80cbc4; margin-top:4px;">Sesli Gorusme Aktif</div><audio id="aud-${karsiKadi}" autoplay playsinline></audio>`;
        document.getElementById("video-izgara").appendChild(kutu);
      }
      const a = document.getElementById(`aud-${karsiKadi}`);
      if (a) {
        a.srcObject = uzakAkis;
        a.muted = false;
        a.play().catch(() => {});
      }
    }
  };

  return pc;
}

  async function webrtcSinyalGeldi(m) {
  if (!aktifKul) return;
  if (m.hedef_kadi && m.hedef_kadi.toLowerCase() !== aktifKul.kadi.toLowerCase()) return;
  if (m.tip === "arama_istegi") {
    if (m.arayan_kadi === aktifKul.kadi) return;
    if (!m.hedef_kadi && m.oda_kodu && m.oda_kodu.startsWith("ozel_") && !m.oda_kodu.toLowerCase().includes(aktifKul.kadi.toLowerCase())) return;
    if (aktifAramaId && aktifAramaId === m.cagri_id) return;
    bekleyenArama = m;
    const androidUygulamasiMi = !!(window.AndroidKoprusu || /; wv\)/i.test(navigator.userAgent));
    if (!androidUygulamasiMi) {
      document.getElementById("gelen-arama-tur").innerText = m.tur === "goruntulu" ? "📹 Gelen Goruntulu Arama" : "📞 Gelen Telefon Aramasi";
      document.getElementById("gelen-arama-kim").innerText = m.arayan_etiket || m.arayan_kadi;
      document.getElementById("modal-gelen-arama").classList.remove("gizli");
      zilSesiBaslat();
    }
  } else if (m.tip === "arama_kabul") {
    zilSesiDurdur();
    calmaSesiDurdur();
    _gorusmeAktifMi = true;
    if (m.tur) aktifAramaTur = m.tur;
    document.getElementById("gorusme-baslik").innerText = (aktifAramaTur === "goruntulu" ? "📹 Goruntulu Gorusme" : "📞 Sesli Gorusme");
    const pc = peerOlustur(m.kabul_eden_kadi, m.kabul_eden_etiket);
    const teklif = await pc.createOffer();
    await pc.setLocalDescription(teklif);
    ws.send(JSON.stringify({
      tip: "webrtc_teklif", cagri_id: aktifAramaId, oda_kodu: m.oda_kodu || aktifOda,
      gonderen_kadi: aktifKul.kadi, gonderen_etiket: aktifKul.gorunen_ad,
      hedef_kadi: m.kabul_eden_kadi, sdp: teklif
    }));
  } else if (m.tip === "arama_red") {
    zilSesiDurdur();
    calmaSesiDurdur();
    if (!_gorusmeAktifMi) {
      mesgulSesiCal();
      alert("Mesgul");
    }
    gorusmeyiBitir(false);
  } else if (m.tip === "webrtc_teklif") {
    if (!yerelAkis && !_cevaplaniyor && !_gorusmeAktifMi) {
      bekleyenArama = {
        cagri_id: m.cagri_id,
        arayan_kadi: m.gonderen_kadi,
        arayan_etiket: m.gonderen_etiket || m.gonderen_kadi,
        tur: m.tur || "goruntulu",
        oda_kodu: m.oda_kodu || aktifOda
      };
      const androidUygulamasiMi = !!(window.AndroidKoprusu || /; wv\)/i.test(navigator.userAgent));
      if (!androidUygulamasiMi) {
        document.getElementById("gelen-arama-tur").innerText = (bekleyenArama.tur === "goruntulu") ? "📹 Gelen Goruntulu Arama" : "📞 Gelen Telefon Aramasi";
        document.getElementById("gelen-arama-kim").innerText = bekleyenArama.arayan_etiket;
        document.getElementById("modal-gelen-arama").classList.remove("gizli");
        zilSesiBaslat();
      }
      return;
    }
    if (!yerelAkis) {
      try { await medyaHazirla(m.tur || aktifAramaTur || "sesli"); } catch (e) {}
    }
    zilSesiDurdur();
    calmaSesiDurdur();
    _gorusmeAktifMi = true;
    aktifAramaTur = m.tur || aktifAramaTur;
    if (m.cagri_id) aktifAramaId = m.cagri_id;
    const pc = peerOlustur(m.gonderen_kadi, m.gonderen_etiket);
    await pc.setRemoteDescription(new RTCSessionDescription(m.sdp));
    const cevap = await pc.createAnswer();
    await pc.setLocalDescription(cevap);
    ws.send(JSON.stringify({
      tip: "webrtc_cevap", cagri_id: m.cagri_id || aktifAramaId, oda_kodu: m.oda_kodu || aktifOda,
      gonderen_kadi: aktifKul.kadi, hedef_kadi: m.gonderen_kadi, sdp: cevap
    }));
  } else if (m.tip === "webrtc_cevap") {
    zilSesiDurdur();
    calmaSesiDurdur();
    const pc = peerMap[m.gonderen_kadi];
    if (pc) await pc.setRemoteDescription(new RTCSessionDescription(m.sdp));
  } else if (m.tip === "webrtc_ice") {
    const pc = peerMap[m.gonderen_kadi];
    if (pc && m.aday) {
      try { await pc.addIceCandidate(new RTCIceCandidate(m.aday)); } catch (e) {}
    }
  } else if (m.tip === "arama_bitti") {
    zilSesiDurdur();
    calmaSesiDurdur();
    const gKadi = (m.gonderen_kadi || "").toLowerCase();
    Object.keys(peerMap).forEach(k => {
      if (!gKadi || k.toLowerCase() === gKadi) {
        try { peerMap[k].close(); } catch (e) {}
        delete peerMap[k];
        const vk = document.getElementById(`vid-kutu-${k}`);
        if (vk) vk.remove();
        const sk = document.getElementById(`ses-kutu-${k}`);
        if (sk) sk.remove();
      }
    });
    if (Object.keys(peerMap).length === 0) gorusmeyiBitir(false);
  }
}

function mikrofonAcKapat() {
  if (!yerelAkis) return;
  const track = yerelAkis.getAudioTracks()[0];
  if (track) {
    track.enabled = !track.enabled;
    const btn = document.getElementById("btn-mikrofon");
    btn.style.background = track.enabled ? "#37474f" : "#c62828";
    btn.innerText = track.enabled ? "🎤" : "🔇";
  }
}

function kameraAcKapat() {
  if (!yerelAkis) return;
  const track = yerelAkis.getVideoTracks()[0];
  if (track) {
    track.enabled = !track.enabled;
    const btn = document.getElementById("btn-kamera");
    btn.style.background = track.enabled ? "#37474f" : "#c62828";
    btn.innerText = track.enabled ? "📷" : "🚫";
  }
}

function videoOdakDegistir(kartEl) {
  const izgara = document.getElementById("video-izgara");
  if (!izgara || !kartEl) return;
  const zatenOdak = kartEl.classList.contains("odak-video");
  izgara.querySelectorAll(".video-kart").forEach(k => k.classList.remove("odak-video"));
  if (zatenOdak) {
    izgara.classList.remove("odak-modu");
  } else {
    izgara.classList.add("odak-modu");
    kartEl.classList.add("odak-video");
  }
}

let sonDokunmaZamani = 0;
let sonDokunulanKart = null;
document.addEventListener("touchend", (e) => {
  const kart = e.target.closest("#video-izgara .video-kart");
  if (!kart) return;
  const simdi = Date.now();
  if (sonDokunulanKart === kart && (simdi - sonDokunmaZamani) < 350) {
    e.preventDefault();
    videoOdakDegistir(kart);
    sonDokunmaZamani = 0;
    sonDokunulanKart = null;
  } else {
    sonDokunmaZamani = simdi;
    sonDokunulanKart = kart;
  }
});

async function kameraYonDegistir() {
  if (!yerelAkis || aktifAramaTur !== "goruntulu") return;
  const hedefYon = (aktifKameraYon === "user") ? "environment" : "user";
  try {
    const eskiVideoTrack = yerelAkis.getVideoTracks()[0];
    if (eskiVideoTrack) {
      yerelAkis.removeTrack(eskiVideoTrack);
      eskiVideoTrack.stop();
    }

    let yeniAkis = null;
    try {
      yeniAkis = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { exact: hedefYon } }
      });
    } catch (err) {
      yeniAkis = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: hedefYon }
      });
    }

    const yeniVideoTrack = yeniAkis.getVideoTracks()[0];
    if (!yeniVideoTrack) return;

    aktifKameraYon = hedefYon;
    yerelAkis.addTrack(yeniVideoTrack);

    const yerelVid = document.getElementById("yerel-video");
    if (yerelVid) {
      yerelVid.srcObject = null;
      yerelVid.srcObject = yerelAkis;
      yerelVid.style.transform = aktifKameraYon === "user" ? "scaleX(-1)" : "none";
      yerelVid.play().catch(() => {});
    }
// Otomatik Yönetici Atama, Modal Üst Katman ve Canlı Kart Kontrol Döngüsü
setInterval(() => {
  const modal = document.getElementById("modal-aktif-gorusme");
  if (!modal || modal.classList.contains("gizli") || typeof aktifKul === "undefined" || !aktifKul) return;

  const davetModal = document.getElementById("modal-gorusme-davet");
  if (davetModal && !davetModal.classList.contains("gizli")) {
    davetModal.style.zIndex = "999999";
  }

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

window.gorusmeyeKisiEkleAc = function() {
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
};

    Object.values(peerMap).forEach(pc => {
      const sender = pc.getSenders().find(s => s.track && s.track.kind === "video");
      if (sender) {
        sender.replaceTrack(yeniVideoTrack).catch(() => {});
      } else {
        pc.addTrack(yeniVideoTrack, yerelAkis);
      }
    });
  } catch (e) {
    alert("Kamera yönü değiştirilemedi: " + e.message);
  }
}
(function konferansModulYukle() {
  if (document.getElementById("script-konferans-js")) return;
  const s = document.createElement("script");
  s.id = "script-konferans-js";
  s.src = "/static/konferans.js?v=" + Date.now();
  document.head.appendChild(s);
})();

function gorusmeyiBitir(bildir = true) {
  zilSesiDurdur();
  calmaSesiDurdur();
  _gorusmeAktifMi = false;
  _cevaplaniyor = false;
  if (bildir) {
    const hedefler = new Set(Object.keys(peerMap));
    const cokluKonferansMi = hedefler.size > 1 || (Array.isArray(window._katilimSirasi) && window._katilimSirasi.length > 2) || (aktifOda && aktifOda.startsWith("konf_"));
    if (!cokluKonferansMi && aktifOda && (aktifOda.startsWith("ozel_") || aktifOda.startsWith("sohbet_")) && typeof aktifKul !== "undefined" && aktifKul) {
      aktifOda.replace(/^(ozel_|sohbet_)/, "").split("_").forEach(k => {
        if (k && k.toLowerCase() !== aktifKul.kadi.toLowerCase()) hedefler.add(k);
      });
    }
    const gKadi = (typeof aktifKul !== "undefined" && aktifKul) ? aktifKul.kadi : "";
    if (ws && ws.readyState === WebSocket.OPEN && aktifOda) {
      if (cokluKonferansMi && window._konferansYonetici && gKadi && window._konferansYonetici.toLowerCase() === gKadi.toLowerCase()) {
        const kalanlar = (window._katilimSirasi || []).filter(x => x.toLowerCase() !== gKadi.toLowerCase());
        const yeniYonetici = kalanlar[0] || Array.from(hedefler)[0] || "";
        if (yeniYonetici) {
          ws.send(JSON.stringify({
            tip: "konferans_yonetici_devir",
            cagri_id: aktifAramaId || "",
            oda_kodu: aktifOda,
            ayrilan_kadi: gKadi,
            yeni_yonetici: yeniYonetici
          }));
        }
      }
      ws.send(JSON.stringify({ tip: "arama_bitti", cagri_id: aktifAramaId || "", oda_kodu: aktifOda, gonderen_kadi: gKadi, hedef_kadi: "" }));
    }
    if (!cokluKonferansMi) {
      if (hedefler.size === 0) {
        fetch("/api/cagri-sonlandir", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cagri_id: aktifAramaId || "", oda_kodu: aktifOda || "", hedef_kadi: "" })
        }).catch(() => {});
      } else {
        hedefler.forEach(karsiKadi => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ tip: "arama_bitti", cagri_id: aktifAramaId || "", oda_kodu: aktifOda || "", gonderen_kadi: gKadi, hedef_kadi: karsiKadi }));
          }
          fetch("/api/cagri-sonlandir", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cagri_id: aktifAramaId || "", oda_kodu: aktifOda || "", hedef_kadi: karsiKadi })
          }).catch(() => {});
        });
      }
    }
  }

  Object.keys(peerMap).forEach(k => {
    try { peerMap[k].close(); } catch (e) {}
    delete peerMap[k];
  });
  if (yerelAkis) {
    try { yerelAkis.getTracks().forEach(t => t.stop()); } catch (e) {}
    yerelAkis = null;
  }
  const yerelVid = document.getElementById("yerel-video");
  if (yerelVid) { try { yerelVid.pause(); } catch (e) {} yerelVid.srcObject = null; }
  aktifAramaId = null;
  bekleyenArama = null;
  document.getElementById("modal-gelen-arama").classList.add("gizli");
  document.getElementById("modal-aktif-gorusme").classList.add("gizli");
  document.querySelectorAll("[id^='vid-kutu-'], [id^='ses-kutu-']").forEach(el => el.remove());
  window._konferansYonetici = "";
  window._katilimSirasi = [];
  window._katilimciEtiketleri = {};
}
