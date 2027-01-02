import os
import re
import json
import psycopg2
import hashlib
import smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta
from werkzeug.utils import secure_filename
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_sock import Sock
import base64
from pywebpush import webpush, WebPushException
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization
import firebase_admin
from firebase_admin import credentials, messaging

try:
    _fb_json = os.environ.get("FIREBASE_CREDENTIALS", "")
    if _fb_json and not firebase_admin._apps:
        firebase_admin.initialize_app(credentials.Certificate(json.loads(_fb_json)))
except Exception as _fb_err:
    print("FIREBASE BASLATMA HATASI:", _fb_err)

app = Flask(__name__)
app.config["SECRET_KEY"] = "mobil-sohbet-2026"
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
app.config["UPLOAD_FOLDER"] = "uploads"
import urllib.request
_base = "https:" + "//unpkg." + "com/leaflet@1.9.4/dist/"
for _fn in ["leaflet.css", "leaflet.js"]:
    _url = _base + _fn
    _p = os.path.join("static", _fn)
    if not os.path.exists(_p):
        try:
            urllib.request.urlretrieve(_url, _p)
        except Exception:
            pass

sock = Sock(app)
bagli_istemciler = {}
aktif_cagrilar = {}
DATABASE_URL = os.environ.get("DATABASE_URL")

def db_baglan():
    return psycopg2.connect(DATABASE_URL)

def sifre_hash(sifre):
    return hashlib.sha256(sifre.strip().encode("utf-8")).hexdigest()

def tel_temizle(tel):
    rakamlar = re.sub(r"\D", "", str(tel or ""))
    return rakamlar[-10:] if len(rakamlar) >= 10 else rakamlar

def db_baslat():
    conn = db_baglan()
    c = conn.cursor()
    c.execute("CREATE TABLE IF NOT EXISTS kullanicilar (id SERIAL PRIMARY KEY, kullanici_adi TEXT UNIQUE, sifre TEXT, gorunen_ad TEXT, unvan TEXT, kurtarma_kodu TEXT, telefon TEXT DEFAULT '')")
    c.execute("CREATE TABLE IF NOT EXISTS odalar (id SERIAL PRIMARY KEY, oda_kodu TEXT UNIQUE, oda_adi TEXT, tur TEXT, gizli_sifre TEXT DEFAULT '')")
    c.execute("CREATE TABLE IF NOT EXISTS mesajlar (id SERIAL PRIMARY KEY, oda_kodu TEXT, gonderen_kadi TEXT, gonderen_etiket TEXT, icerik TEXT, dosya_adi TEXT DEFAULT '', dosya_yolu TEXT DEFAULT '', tarih TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS ayarlar (anahtar TEXT PRIMARY KEY, deger TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS gizli_kisiler (sahip_kadi TEXT, gizlenen_kadi TEXT, PRIMARY KEY (sahip_kadi, gizlenen_kadi))")
    c.execute("CREATE TABLE IF NOT EXISTS mesaj_tepkiler (mesaj_id INTEGER, kadi TEXT, emoji TEXT, PRIMARY KEY (mesaj_id, kadi))")
    c.execute("CREATE TABLE IF NOT EXISTS push_abonelikler (kadi TEXT PRIMARY KEY, abonelik_json TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS fcm_tokenlar (kadi TEXT PRIMARY KEY, token TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS gizli_mesajlar (kadi TEXT, mesaj_id INTEGER, PRIMARY KEY (kadi, mesaj_id))")
    c.execute("ALTER TABLE mesajlar ADD COLUMN IF NOT EXISTS olusturma_ts BIGINT DEFAULT 0")
    c.execute("ALTER TABLE mesajlar ADD COLUMN IF NOT EXISTS durum TEXT DEFAULT 'gonderildi'")
    c.execute("ALTER TABLE mesajlar ADD COLUMN IF NOT EXISTS iletim_zamani TEXT DEFAULT ''")
    c.execute("ALTER TABLE mesajlar ADD COLUMN IF NOT EXISTS okunma_zamani TEXT DEFAULT ''")
    c.execute("SELECT deger FROM ayarlar WHERE anahtar='vapid_private'")
    if not c.fetchone():
        ozel_anahtar = ec.generate_private_key(ec.SECP256R1())
        priv_bytes = ozel_anahtar.private_numbers().private_value.to_bytes(32, "big")
        pub_bytes = ozel_anahtar.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        priv_b64 = base64.urlsafe_b64encode(priv_bytes).rstrip(b"=").decode("ascii")
        pub_b64 = base64.urlsafe_b64encode(pub_bytes).rstrip(b"=").decode("ascii")
        c.execute("INSERT INTO ayarlar (anahtar, deger) VALUES ('vapid_private', %s), ('vapid_public', %s)", (priv_b64, pub_b64))
    c.execute("DELETE FROM odalar WHERE oda_kodu = 'genel'")
    conn.commit()
    conn.close()

db_baslat()

@app.route("/sw.js")
def service_worker():
    return send_from_directory("static", "sw.js", mimetype="application/javascript")

@app.route("/")
def ana_sayfa():
    return render_template("index.html")

@app.route("/uploads/<filename>")
def dosya_indir(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)

@app.route("/api/kayit", methods=["POST"])
def kayit():
    d = request.json
    kadi = d.get("kullanici_adi", "").strip().lower()
    sifre = d.get("sifre", "").strip()
    gorunen = d.get("gorunen_ad", "").strip() or kadi
    unvan = d.get("unvan", "").strip()
    kurtarma = d.get("kurtarma_kodu", "").strip() or "1234"
    telefon = tel_temizle(d.get("telefon", ""))
    if not kadi or not sifre or not telefon:
        return jsonify({"ok": False, "mesaj": "Kullanici adi, telefon numarasi ve sifre zorunludur."})
    try:
        conn = db_baglan()
        c = conn.cursor()
        c.execute("INSERT INTO kullanicilar (kullanici_adi, sifre, gorunen_ad, unvan, kurtarma_kodu, telefon) VALUES (%s, %s, %s, %s, %s, %s)", (kadi, sifre_hash(sifre), gorunen, unvan, kurtarma, telefon))
        conn.commit()
        conn.close()
        return jsonify({"ok": True, "mesaj": "Kayit basarili! Simdi giris yapabilirsiniz."})
    except psycopg2.IntegrityError:
        return jsonify({"ok": False, "mesaj": "Bu kullanici adi zaten alinmis."})

@app.route("/api/giris", methods=["POST"])
def giris():
    d = request.json
    kadi = d.get("kullanici_adi", "").strip().lower()
    sifre = d.get("sifre", "").strip()
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kullanici_adi, gorunen_ad, unvan, telefon FROM kullanicilar WHERE kullanici_adi=%s AND sifre=%s", (kadi, sifre_hash(sifre)))
    kul = c.fetchone()
    conn.close()
    if kul:
        return jsonify({"ok": True, "kullanici": {"kadi": kul[0], "gorunen_ad": kul[1], "unvan": kul[2] or "", "telefon": kul[3] or ""}})
    return jsonify({"ok": False, "mesaj": "Kullanici adi veya sifre hatali!"})

@app.route("/api/numara_kontrol", methods=["POST"])
def numara_kontrol():
    d = request.json
    benim_kadi = d.get("benim_kadi", "").strip().lower()
    aranan = d.get("telefon", "").strip().lower()
    rakamlar = "".join(filter(str.isdigit, aranan))
    son10 = rakamlar[-10:] if len(rakamlar) >= 10 else ""
    conn = db_baglan()
    c = conn.cursor()
    if son10:
        c.execute("SELECT kullanici_adi, gorunen_ad, unvan FROM kullanicilar WHERE RIGHT(telefon, 10) = %s AND kullanici_adi != %s", (son10, benim_kadi))
    else:
        c.execute("SELECT kullanici_adi, gorunen_ad, unvan FROM kullanicilar WHERE (kullanici_adi = %s OR LOWER(gorunen_ad) = %s) AND kullanici_adi != %s", (aranan, aranan, benim_kadi))
    hedef = c.fetchone()
    if not hedef:
        conn.close()
        return jsonify({"ok": True, "kayitli": False, "bulundu": False, "son10": son10})
    hedef_kadi, hedef_ad, hedef_unvan = hedef
    c.execute("DELETE FROM gizli_kisiler WHERE (sahip_kadi=%s AND gizlenen_kadi=%s) OR (sahip_kadi=%s AND gizlenen_kadi=%s)", (benim_kadi, hedef_kadi, hedef_kadi, benim_kadi))
    oda_kodu = "ozel_" + "_".join(sorted([benim_kadi, hedef_kadi]))
    oda_adi = f"{hedef_ad}" + (f" ({hedef_unvan})" if hedef_unvan else "")
    c.execute("INSERT INTO odalar (oda_kodu, oda_adi, tur, gizli_sifre) VALUES (%s, %s, 'ozel', '') ON CONFLICT (oda_kodu) DO NOTHING", (oda_kodu, oda_adi))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "kayitli": True, "bulundu": True, "oda_kodu": oda_kodu, "oda_adi": oda_adi})

@app.route("/api/sifre_yenile", methods=["POST"])
def sifre_yenile():
    d = request.json
    kadi = d.get("kullanici_adi", "").strip().lower()
    kurtarma = d.get("kurtarma_kodu", "").strip()
    yeni_sifre = d.get("yeni_sifre", "").strip()
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT id FROM kullanicilar WHERE kullanici_adi=%s AND kurtarma_kodu=%s", (kadi, kurtarma))
    if not c.fetchone():
        conn.close()
        return jsonify({"ok": False, "mesaj": "Kullanici adi veya kurtarma kodu eslesmedi!"})
    c.execute("UPDATE kullanicilar SET sifre=%s WHERE kullanici_adi=%s", (sifre_hash(yeni_sifre), kadi))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "mesaj": "Sifreniz basariyla yenilendi!"})

@app.route("/api/profil_guncelle", methods=["POST"])
def profil_guncelle():
    d = request.json
    kadi = d.get("kullanici_adi", "")
    gorunen = d.get("gorunen_ad", "").strip() or kadi
    unvan = d.get("unvan", "").strip()
    telefon = tel_temizle(d.get("telefon", ""))
    conn = db_baglan()
    c = conn.cursor()
    if telefon:
        c.execute("UPDATE kullanicilar SET gorunen_ad=%s, unvan=%s, telefon=%s WHERE kullanici_adi=%s", (gorunen, unvan, telefon, kadi))
    else:
        c.execute("UPDATE kullanicilar SET gorunen_ad=%s, unvan=%s WHERE kullanici_adi=%s", (gorunen, unvan, kadi))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "gorunen_ad": gorunen, "unvan": unvan, "telefon": telefon})

@app.route("/api/veriler", methods=["GET"])
def veriler():
    kadi = request.args.get("kadi", "").strip().lower()
    if "aktif_kullanici_zaman" not in globals():
        globals()["aktif_kullanici_zaman"] = {}
    conn = db_baglan()
    c = conn.cursor()
    c.execute("ALTER TABLE kullanicilar ADD COLUMN IF NOT EXISTS son_gorulme TEXT DEFAULT ''")
    if kadi:
        globals()["aktif_kullanici_zaman"][kadi] = datetime.now().timestamp()
        tr_zaman = (datetime.utcnow() + timedelta(hours=3)).strftime("%d.%m.%Y %H:%M")
        c.execute("UPDATE kullanicilar SET son_gorulme=%s WHERE LOWER(kullanici_adi)=%s", (tr_zaman, kadi))
        conn.commit()
    c.execute("SELECT kullanici_adi, gorunen_ad, unvan, telefon, COALESCE(son_gorulme, '') FROM kullanicilar WHERE kullanici_adi != %s ORDER BY gorunen_ad ASC", (kadi,))
    tum_kul = c.fetchall()
    ad_map = {r[0]: r[1] + (f" ({r[2]})" if r[2] else "") for r in tum_kul}
    kisiler = [{"kadi": r[0], "gorunen_ad": r[1], "unvan": r[2] or "", "telefon": r[3] or "", "son_gorulme": r[4] or ""} for r in tum_kul]

    c.execute("SELECT oda_kodu, oda_adi, tur, CASE WHEN gizli_sifre != '' THEN 1 ELSE 0 END FROM odalar WHERE tur != 'ozel' ORDER BY id ASC")
    odalar = [{"oda_kodu": r[0], "oda_adi": r[1], "tur": r[2], "kilitli": bool(r[3])} for r in c.fetchall()]

    c.execute("""
        SELECT DISTINCT m.oda_kodu
        FROM mesajlar m
        WHERE (m.oda_kodu LIKE %s OR m.oda_kodu LIKE %s)
          AND m.id NOT IN (SELECT mesaj_id FROM gizli_mesajlar WHERE kadi=%s)
    """, (f"ozel_{kadi}_%", f"ozel_%_{kadi}", kadi))
    for (okod,) in c.fetchall():
        parcalar = [p for p in okod.replace("ozel_", "", 1).split("_") if p != kadi]
        karsi_kadi = parcalar[0] if parcalar else ""
        karsi_ad = ad_map.get(karsi_kadi, karsi_kadi)
        odalar.append({"oda_kodu": okod, "oda_adi": f"👤 {karsi_ad}", "tur": "ozel", "kilitli": False})
    
    for o in odalar:
        c.execute("""
            SELECT *
            FROM mesajlar
            WHERE oda_kodu=%s
              AND id NOT IN (SELECT mesaj_id FROM gizli_mesajlar WHERE kadi=%s)
            ORDER BY id DESC LIMIT 1
        """, (o["oda_kodu"], kadi))
        sm = c.fetchone()
        if sm:
            cols = [desc[0] for desc in c.description]
            row = dict(zip(cols, sm))
            o["son_gonderen"] = row.get("kadi") or row.get("gonderen") or row.get("kullanici_adi") or ""
            icerik_val = row.get("icerik") or ""
            dosya_val = row.get("dosya_adi") or ""
            o["son_mesaj"] = (icerik_val or (f"📎 {dosya_val}" if dosya_val else "")).strip()
            o["son_tarih"] = row.get("tarih") or row.get("zaman") or ""
            o["son_durum"] = row.get("durum") or "iletildi"
        else:
            o["son_gonderen"] = ""
            o["son_mesaj"] = ""
            o["son_tarih"] = ""
            o["son_durum"] = ""

    conn.close()

    simdi_ts = datetime.now().timestamp()
    aktif_map = globals().get("aktif_kullanici_zaman", {})
    aktif_listesi = [u for u, ts in list(aktif_map.items()) if simdi_ts - ts < 6]
    return jsonify({"kisiler": kisiler, "odalar": odalar, "aktif_kullanicilar": aktif_listesi})


@app.route("/api/pasif-yap", methods=["GET", "POST"])
def pasif_yap():
    kadi = (request.args.get("kadi") or "").strip().lower()
    if kadi:
        globals().get("aktif_kullanici_zaman", {}).pop(kadi, None)
        pkt = json.dumps({"tip": "durum_guncelle", "kadi": kadi})
        for istemci in list(bagli_istemciler.keys()):
            try:
                istemci.send(pkt)
            except Exception:
                pass
    return jsonify({"ok": True})

@app.route("/api/oda_olustur", methods=["POST"])
def oda_olustur():
    d = request.json
    adi = d.get("oda_adi", "").strip()
    gizli_sifre = d.get("gizli_sifre", "").strip()
    if not adi:
        return jsonify({"ok": False, "mesaj": "Oda adi bos olamaz."})
    kod = ("gizli_" if gizli_sifre else "grup_") + datetime.now().strftime("%Y%m%d%H%M%S")
    tur = "gizli" if gizli_sifre else "grup"
    conn = db_baglan()
    c = conn.cursor()
    c.execute("INSERT INTO odalar (oda_kodu, oda_adi, tur, gizli_sifre) VALUES (%s, %s, %s, %s)", (kod, adi, tur, sifre_hash(gizli_sifre) if gizli_sifre else ""))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "oda_kodu": kod, "oda_adi": adi, "tur": tur, "kilitli": bool(gizli_sifre)})

@app.route("/api/oda_sil", methods=["POST"])
def oda_sil():
    d = request.json
    kod = d.get("oda_kodu", "").strip()
    benim_kadi = d.get("benim_kadi", "").strip().lower()
    if not kod or kod == "genel":
        return jsonify({"ok": False, "mesaj": "Genel sohbet odasi silinemez, ancak icindeki mesajlari basili tutarak silebilirsiniz."})
    conn = db_baglan()
    c = conn.cursor()
    if kod.startswith("ozel_") and benim_kadi:
        parcalar = kod.split("_")[1:]
        alternatif_kod = "ozel_" + "_".join(reversed(parcalar)) if len(parcalar) == 2 else kod
        c.execute("INSERT INTO gizli_mesajlar (kadi, mesaj_id) SELECT %s, id FROM mesajlar WHERE oda_kodu IN (%s, %s) ON CONFLICT DO NOTHING", (benim_kadi, kod, alternatif_kod))
        conn.commit()
        conn.close()
        return jsonify({"ok": True, "mesaj": "Sohbet gecmisi kalici olarak temizlendi."})
    c.execute("DELETE FROM mesajlar WHERE oda_kodu=%s", (kod,))
    c.execute("DELETE FROM odalar WHERE oda_kodu=%s", (kod,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "mesaj": "Sohbet odasi silindi."})

@app.route("/api/oda_dogrula", methods=["POST"])
def oda_dogrula():
    d = request.json
    kod = d.get("oda_kodu", "")
    girilen = d.get("sifre", "").strip()
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT gizli_sifre FROM odalar WHERE oda_kodu=%s", (kod,))
    row = c.fetchone()
    conn.close()
    if row and (row[0] == "" or row[0] == sifre_hash(girilen)):
        return jsonify({"ok": True})
    return jsonify({"ok": False, "mesaj": "Gizli sohbet parolasi yanlis!"})

@app.route("/api/yeni_mesaj_kontrol")
def yeni_mesaj_kontrol():
    kadi = request.args.get("kadi", "").strip().lower()
    son_id = int(request.args.get("son_id", "0"))
    conn = db_baglan()
    c = conn.cursor()
    c.execute("""
        SELECT id, oda_kodu, gonderen_kadi, gonderen_etiket, icerik, dosya_adi
        FROM mesajlar
        WHERE id > %s
          AND gonderen_kadi != %s
          AND (oda_kodu = 'genel' OR oda_kodu LIKE %s OR oda_kodu LIKE %s)
        ORDER BY id ASC
    """, (son_id, kadi, f"ozel_{kadi}_%", f"ozel_%_{kadi}"))
    liste = [{"id": r[0], "oda_kodu": r[1], "kadi": r[2], "etiket": r[3], "icerik": r[4], "dosya_adi": r[5]} for r in c.fetchall()]
    conn.close()
    return jsonify(liste)

@app.route("/api/mesajlar/<oda_kodu>")
def oda_mesajlari(oda_kodu):
    kadi = request.args.get("kadi", "").strip().lower()
    conn = db_baglan()
    c = conn.cursor()
    c.execute("""
        SELECT id, gonderen_kadi, gonderen_etiket, icerik, dosya_adi, dosya_yolu, tarih,
               COALESCE(olusturma_ts, 0), COALESCE(durum, 'gonderildi'), COALESCE(iletim_zamani, ''), COALESCE(okunma_zamani, '')
        FROM mesajlar
        WHERE oda_kodu=%s
          AND id NOT IN (SELECT mesaj_id FROM gizli_mesajlar WHERE kadi=%s)
        ORDER BY id ASC LIMIT 200
    """, (oda_kodu, kadi))
    satirlar = c.fetchall()
    mesaj_idler = [r[0] for r in satirlar]
    tepki_map = {}
    if mesaj_idler:
        c.execute("SELECT mesaj_id, kadi, emoji FROM mesaj_tepkiler WHERE mesaj_id = ANY(%s)", (mesaj_idler,))
        for mid, tkadi, temoji in c.fetchall():
            tepki_map.setdefault(mid, []).append({"kadi": tkadi, "emoji": temoji})
    liste = [{
        "id": r[0], "kadi": r[1], "etiket": r[2], "icerik": r[3],
        "dosya_adi": r[4], "dosya_yolu": r[5], "tarih": r[6],
        "olusturma_ts": r[7], "durum": r[8], "iletim_zamani": r[9], "okunma_zamani": r[10],
        "tepkiler": tepki_map.get(r[0], [])
    } for r in satirlar]
    conn.close()
    return jsonify(liste)
@app.route("/api/mesaj_durum", methods=["POST"])
def mesaj_durum():
    d = request.json
    oda = d.get("oda_kodu", "")
    okuyan_kadi = d.get("kadi", "").strip().lower()
    yeni_durum = d.get("durum", "okundu")
    zaman_str = datetime.now().strftime("%d.%m.%Y %H:%M")
    conn = db_baglan()
    c = conn.cursor()
    if yeni_durum == "okundu":
        c.execute("""
            UPDATE mesajlar
            SET durum = 'okundu',
                okunma_zamani = CASE WHEN okunma_zamani = '' THEN %s ELSE okunma_zamani END,
                iletim_zamani = CASE WHEN iletim_zamani = '' THEN %s ELSE iletim_zamani END
            WHERE oda_kodu = %s AND gonderen_kadi != %s AND durum != 'okundu'
            RETURNING id
        """, (zaman_str, zaman_str, oda, okuyan_kadi))
    else:
        c.execute("""
            UPDATE mesajlar
            SET durum = 'iletildi',
                iletim_zamani = CASE WHEN iletim_zamani = '' THEN %s ELSE iletim_zamani END
            WHERE oda_kodu = %s AND gonderen_kadi != %s AND durum = 'gonderildi'
            RETURNING id
        """, (zaman_str, oda, okuyan_kadi))
    guncellenen_idler = [r[0] for r in c.fetchall()]
    conn.commit()
    conn.close()
    if guncellenen_idler:
        paket = json.dumps({
            "tip": "durum_guncellendi",
            "oda_kodu": oda,
            "durum": yeni_durum,
            "zaman": zaman_str,
            "idler": guncellenen_idler
        })
        for istemci, istemci_odasi in list(bagli_istemciler.items()):
            try:
                istemci.send(paket)
            except Exception:
                pass
    return jsonify({"ok": True, "idler": guncellenen_idler, "zaman": zaman_str})

@app.route("/api/mesaj_sil", methods=["POST"])
def mesaj_sil():
    d = request.json
    mid = d.get("id")
    oda = d.get("oda_kodu", "")
    kadi = d.get("kadi", "").strip().lower()
    tur = d.get("tur", "benden")
    conn = db_baglan()
    c = conn.cursor()
    if tur == "herkesten":
        c.execute("SELECT gonderen_kadi, COALESCE(olusturma_ts, 0) FROM mesajlar WHERE id=%s", (mid,))
        row = c.fetchone()
        if not row:
            conn.close()
            return jsonify({"ok": False, "mesaj": "Mesaj bulunamadi."})
        gonderen, ts = row
        simdi_ms = int(datetime.now().timestamp() * 1000)
        if gonderen != kadi or (ts > 0 and (simdi_ms - ts) > 120000):
            conn.close()
            return jsonify({"ok": False, "mesaj": "Herkesten silme suresi (2 dakika) dolmus."})
        c.execute("DELETE FROM mesajlar WHERE id=%s", (mid,))
        c.execute("DELETE FROM gizli_mesajlar WHERE mesaj_id=%s", (mid,))
        conn.commit()
        conn.close()
        paket = json.dumps({"tip": "mesaj_silindi", "id": mid, "oda_kodu": oda})
        for istemci, istemci_odasi in list(bagli_istemciler.items()):
            if istemci_odasi == oda or oda.startswith("ozel_"):
                try:
                    istemci.send(paket)
                except Exception:
                    pass
        return jsonify({"ok": True, "mesaj": "Mesaj herkesten silindi."})
    else:
        if kadi:
            c.execute("INSERT INTO gizli_mesajlar (kadi, mesaj_id) VALUES (%s, %s) ON CONFLICT DO NOTHING", (kadi, mid))
        conn.commit()
        conn.close()
        return jsonify({"ok": True, "mesaj": "Mesaj sizden silindi."})
@app.route("/api/mesaj_tepki", methods=["POST"])
def mesaj_tepki():
    d = request.json
    mid = d.get("id")
    oda = d.get("oda_kodu", "")
    kadi = d.get("kadi", "").strip().lower()
    emoji = d.get("emoji", "").strip()
    if not mid or not kadi:
        return jsonify({"ok": False})
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT emoji FROM mesaj_tepkiler WHERE mesaj_id=%s AND kadi=%s", (mid, kadi))
    mevcut = c.fetchone()
    if mevcut and mevcut[0] == emoji:
        c.execute("DELETE FROM mesaj_tepkiler WHERE mesaj_id=%s AND kadi=%s", (mid, kadi))
    else:
        c.execute("""
            INSERT INTO mesaj_tepkiler (mesaj_id, kadi, emoji)
            VALUES (%s, %s, %s)
            ON CONFLICT (mesaj_id, kadi) DO UPDATE SET emoji = EXCLUDED.emoji
        """, (mid, kadi, emoji))
    c.execute("SELECT kadi, emoji FROM mesaj_tepkiler WHERE mesaj_id=%s", (mid,))
    guncel_tepkiler = [{"kadi": r[0], "emoji": r[1]} for r in c.fetchall()]
    conn.commit()
    conn.close()
    paket = json.dumps({"tip": "mesaj_tepki_guncellendi", "id": mid, "oda_kodu": oda, "tepkiler": guncel_tepkiler})
    for istemci, istemci_odasi in list(bagli_istemciler.items()):
        if istemci_odasi == oda or oda.startswith("ozel_"):
            try:
                istemci.send(paket)
            except Exception:
                pass
    return jsonify({"ok": True, "tepkiler": guncel_tepkiler})

@app.route("/api/dosya_yukle", methods=["POST"])
def dosya_yukle():
    if "dosya" not in request.files:
        return jsonify({"ok": False})
    f = request.files["dosya"]
    if not f.filename:
        return jsonify({"ok": False})
    guvenli_ad = datetime.now().strftime("%Y%m%d_%H%M%S_") + secure_filename(f.filename)
    f.save(os.path.join(app.config["UPLOAD_FOLDER"], guvenli_ad))
    return jsonify({"ok": True, "dosya_adi": f.filename, "dosya_yolu": f"/uploads/{guvenli_ad}"})

@app.route("/api/smtp_kaydet", methods=["POST"])
def smtp_kaydet():
    d = request.json
    conn = db_baglan()
    c = conn.cursor()
    for k in ["smtp_kul", "smtp_sif", "smtp_srv", "smtp_prt"]:
        if k in d:
            c.execute("INSERT INTO ayarlar (anahtar, deger) VALUES (%s, %s) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger", (k, str(d[k]).strip()))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "mesaj": "E-posta sunucu ayarlari kaydedildi."})

@app.route("/api/eposta_gonder", methods=["POST"])
def eposta_gonder():
    d = request.json
    alici = d.get("alici", "").strip()
    konu = d.get("konu", "Sohbet Paylasimi")
    icerik = d.get("icerik", "")
    dosya_yolu = d.get("dosya_yolu", "")
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT anahtar, deger FROM ayarlar")
    ayar = dict(c.fetchall())
    conn.close()
    smtp_kul = ayar.get("smtp_kul", "")
    smtp_sif = ayar.get("smtp_sif", "")
    smtp_srv = ayar.get("smtp_srv", "https://gmail.com")
    smtp_prt = int(ayar.get("smtp_prt", "587"))
    if not smtp_kul or not smtp_sif:
        return jsonify({"ok": False, "mesaj": "Once Ayarlar menusunden Gonderici E-Posta (SMTP) bilgilerini kaydedin."})
    try:
        msg = EmailMessage()
        msg["Subject"] = konu
        msg["From"] = smtp_kul
        msg["To"] = alici
        msg.set_content(icerik or "Ekli dosya sohbet uygulamasindan gonderilmistir.")
        if dosya_yolu:
            tam_yol = os.path.join(app.config["UPLOAD_FOLDER"], os.path.basename(dosya_yolu))
            if os.path.exists(tam_yol):
                with open(tam_yol, "rb") as fp:
                    msg.add_attachment(fp.read(), maintype="application", subtype="octet-stream", filename=os.path.basename(tam_yol))
        with smtplib.SMTP(smtp_srv, smtp_prt) as srv:
            srv.starttls()
            srv.login(smtp_kul, smtp_sif)
            srv.send_message(msg)
        return jsonify({"ok": True, "mesaj": f"E-posta {alici} adresine gonderildi!"})
    except Exception as e:
        return jsonify({"ok": False, "mesaj": f"E-posta hatasi: {e}"})

@sock.route("/ws")
def websocket_baglanti(ws):
    bagli_istemciler[ws] = None
    try:
        while True:
            ham = ws.receive()
            if not ham:
                break
            veri = json.loads(ham)
            ws_kadi = (veri.get("kadi") or veri.get("arayan_kadi") or veri.get("gonderen_kadi") or "").strip().lower()
            if veri.get("tip") == "pasif_oldu":
                if ws_kadi:
                    globals().get("aktif_kullanici_zaman", {}).pop(ws_kadi, None)
                    pkt = json.dumps({"tip": "durum_guncelle", "kadi": ws_kadi})
                    for istemci in list(bagli_istemciler.keys()):
                        if istemci != ws:
                            try:
                                istemci.send(pkt)
                            except Exception:
                                pass
                continue

                globals().setdefault("ws_kullanici_map", {})[ws] = ws_kadi
                globals().setdefault("aktif_kullanici_zaman", {})[ws_kadi] = datetime.now().timestamp()
            if veri.get("tip") == "katil":

                oda_kodu = veri.get("oda_kodu")
                bagli_istemciler[ws] = oda_kodu
                if oda_kodu in aktif_cagrilar:
                    cagri_bilgi = aktif_cagrilar[oda_kodu]
                    if (datetime.now().timestamp() - cagri_bilgi.get("_ts", 0)) < 45:
                        try:
                            ws.send(json.dumps(cagri_bilgi["paket"]))
                        except Exception:
                            pass
                    else:
                        aktif_cagrilar.pop(oda_kodu, None)
            elif veri.get("tip") == "mesaj":

                oda = veri["oda_kodu"]
                kadi = veri["kadi"]
                etiket = veri["etiket"]
                icerik = veri.get("icerik", "").strip()
                dosya_adi = veri.get("dosya_adi", "")
                dosya_yolu = veri.get("dosya_yolu", "")
                tarih = datetime.now().strftime("%d.%m.%Y %H:%M")
                conn = db_baglan()
                c = conn.cursor()
                simdi_ts = int(datetime.now().timestamp() * 1000)
                c.execute("INSERT INTO mesajlar (oda_kodu, gonderen_kadi, gonderen_etiket, icerik, dosya_adi, dosya_yolu, tarih, olusturma_ts) VALUES (%s, %s, %s, %s, %s, %s, %s, %s) RETURNING id", (oda, kadi, etiket, icerik, dosya_adi, dosya_yolu, tarih, simdi_ts))
                mid = c.fetchone()[0]
                conn.commit()
                conn.close()
                push_bildirim_at(oda, kadi, etiket, icerik, dosya_adi)
                paket = json.dumps({"tip": "yeni_mesaj", "id": mid, "oda_kodu": oda, "kadi": kadi, "etiket": etiket, "icerik": icerik, "dosya_adi": dosya_adi, "dosya_yolu": dosya_yolu, "tarih": tarih, "olusturma_ts": simdi_ts, "durum": "gonderildi", "iletim_zamani": "", "okunma_zamani": ""})
                for istemci, istemci_odasi in list(bagli_istemciler.items()):
                    if istemci_odasi == oda or oda.startswith("ozel_"):
                        try:
                            istemci.send(paket)
                        except Exception:
                            pass
            elif veri.get("tip") == "canli_konum":
                oda = veri.get("oda_kodu", "")
                paket = json.dumps({
                    "tip": "canli_konum",
                    "oda_kodu": oda,
                    "kadi": veri.get("kadi", ""),
                    "etiket": veri.get("etiket", ""),
                    "enlem": veri.get("enlem"),
                    "boylam": veri.get("boylam"),
                    "aktif": veri.get("aktif", True)
                })
                for istemci, istemci_odasi in list(bagli_istemciler.items()):
                    if istemci != ws and (istemci_odasi == oda or oda.startswith("ozel_")):
                        try:
                            istemci.send(paket)
                        except Exception:
                            pass
                    elif veri.get("tip") in (
                        "arama_istegi", "arama_kabul", "arama_red", "arama_bitti",
                        "arama_davet", "webrtc_teklif", "webrtc_cevap", "webrtc_ice",
                        "konferans_durum_yayin", "konferans_oda_gecis",
                        "konferans_yonetici_devir", "konferans_yonetici_komut"
                    ):
                hedef_kadi = veri.get("hedef_kadi", "")
                oda = veri.get("oda_kodu", "")
                tip = veri.get("tip")
                paket = json.dumps(veri)

                if tip == "arama_istegi" and oda:
                    aktif_cagrilar[oda] = {"paket": veri, "_ts": datetime.now().timestamp()}
                elif tip in ("arama_kabul", "arama_red", "arama_bitti") and oda:
                    aktif_cagrilar.pop(oda, None)
                    if tip in ("arama_red", "arama_bitti"):
                        gonderen = (veri.get("gonderen_kadi") or veri.get("arayan_kadi") or veri.get("kabul_eden_kadi") or "").strip().lower()
                        if hedef_kadi:
                            hedefler = [hedef_kadi]
                        elif oda.startswith("ozel_"):
                            hedefler = [p for p in oda.replace("ozel_", "", 1).split("_") if p.lower() != gonderen]
                        else:
                            conn = db_baglan()
                            c = conn.cursor()
                            c.execute("SELECT kadi FROM fcm_tokenlar WHERE LOWER(kadi) != %s", (gonderen,))
                            hedefler = [r[0] for r in c.fetchall()]
                            conn.close()
                        if hedefler:
                            threading.Thread(target=fcm_iptal_gonder, args=(hedefler, str(oda)), daemon=True).start()
                for istemci, istemci_odasi in list(bagli_istemciler.items()):
                    if istemci == ws:
                        continue
                    if tip not in ("arama_istegi", "arama_red", "arama_bitti") and oda and istemci_odasi != oda:
                        continue
                    try:
                        istemci.send(paket)
                    except Exception:
                        bagli_istemciler.pop(istemci, None)

                if tip == "arama_istegi":
                    arayan_kadi = veri.get("arayan_kadi", "")
                    arayan_etiket = veri.get("arayan_etiket", arayan_kadi)
                    tur = veri.get("tur", "goruntulu")
                    cagri_id = veri.get("cagri_id", "")
                    push_arama_bildirimi_at(oda, arayan_kadi, arayan_etiket, tur, cagri_id, hedef_kadi)

    finally:
        bagli_istemciler.pop(ws, None)
        kapanan_kadi = globals().get("ws_kullanici_map", {}).pop(ws, None)
        if kapanan_kadi:
            globals().get("aktif_kullanici_zaman", {}).pop(kapanan_kadi, None)
        kapanan_kadi = globals().get("ws_kullanici_map", {}).pop(ws, None)
        if kapanan_kadi:
            globals().get("aktif_kullanici_zaman", {}).pop(kapanan_kadi, None)

@app.route('/.well-known/assetlinks.json')
def assetlinks():
    return app.response_class(
        response='[{"relation": ["delegate_permission/common.handle_all_urls"], "target": {"namespace": "android_app", "package_name": "com.onrender.haseha42_1.twa", "sha256_cert_fingerprints": ["21:27:DB:01:CB:3F:A8:AC:51:02:88:93:72:42:BB:BD:EC:A9:EB:A5:DB:E7:07:6F:AB:1E:C6:75:E9:43:7F:88"]}}]',
        status=200,
        mimetype='application/json'
    )

@app.route("/api/vapid_public")
def vapid_public():
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT deger FROM ayarlar WHERE anahtar='vapid_public'")
    row = c.fetchone()
    conn.close()
    return jsonify({"public_key": row[0] if row else ""})

@app.route("/api/push_abone_ol", methods=["POST"])
def push_abone_ol():
    d = request.json
    kadi = d.get("kadi", "").strip().lower()
    abonelik = json.dumps(d.get("abonelik", {}))
    if kadi and abonelik != "{}":
        conn = db_baglan()
        c = conn.cursor()
        c.execute("INSERT INTO push_abonelikler (kadi, abonelik_json) VALUES (%s, %s) ON CONFLICT (kadi) DO UPDATE SET abonelik_json = EXCLUDED.abonelik_json", (kadi, abonelik))
        conn.commit()
        conn.close()
    return jsonify({"ok": True})

_son_bildirimler = {}

@app.route("/api/son_bildirim_oda")
def api_son_bildirim_oda():
    kadi = request.args.get("kadi", "").strip().lower()
    kayit = _son_bildirimler.pop(kadi, None)
    if kayit and (datetime.now().timestamp() - kayit["ts"]) < 90:
        return jsonify({"oda_kodu": kayit["oda"], "oda_adi": kayit["etiket"]})
    return jsonify({"oda_kodu": ""})

def push_bildirim_at(oda, gonderen_kadi, etiket, icerik, dosya_adi):
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('vapid_private', 'vapid_public')")
    anahtarlar = dict(c.fetchall())
    if oda.startswith("ozel_"):
        parcalar = [p for p in oda.replace("ozel_", "", 1).split("_") if p != gonderen_kadi]
        for p in parcalar:
            _son_bildirimler[p.lower()] = {"oda": oda, "etiket": etiket, "ts": datetime.now().timestamp()}
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi = ANY(%s)", (parcalar,))
        aboneler = c.fetchall()
        c.execute("SELECT kadi, token FROM fcm_tokenlar WHERE LOWER(kadi) = ANY(%s)", ([k.lower() for k in parcalar],))
        fcm_kayitlar = c.fetchall()
    else:
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi != %s", (gonderen_kadi,))
        aboneler = c.fetchall()
        c.execute("SELECT kadi, token FROM fcm_tokenlar WHERE LOWER(kadi) != %s", (gonderen_kadi.lower(),))
        fcm_kayitlar = c.fetchall()
        for k, _ in list(aboneler) + list(fcm_kayitlar):
            _son_bildirimler[str(k).lower()] = {"oda": oda, "etiket": etiket, "ts": datetime.now().timestamp()}
    conn.close()

    for kadi_alici, ab_json in aboneler:
        if _kullanici_odada_mi(kadi_alici, oda):
            continue
        try:
            veri = json.dumps({"baslik": f"💬 {etiket}", "metin": icerik or f"📎 {dosya_adi}", "oda_kodu": oda, "oda_adi": etiket, "alici_kadi": kadi_alici})
            webpush(subscription_info=json.loads(ab_json), data=veri, vapid_private_key=anahtarlar["vapid_private"], vapid_claims={"sub": "mailto:destek@haseha.app"})
        except Exception as e:
            print("PUSH HATASI:", kadi_alici, e)
    if firebase_admin._apps:
        for kadi_alici, tok in fcm_kayitlar:
            if _kullanici_odada_mi(kadi_alici, oda):
                continue
            try:
                fcm_msg = messaging.Message(
                    data={
                        "tip": "yeni_mesaj",
                        "baslik": f"💬 {etiket}",
                        "metin": icerik or f"📎 {dosya_adi}",
                        "oda_kodu": str(oda),
                        "alici_kadi": str(kadi_alici)
                    },
                    android=messaging.AndroidConfig(priority="high"),
                    token=tok
                )
                messaging.send(fcm_msg)
            except Exception as e:
                print("FCM MESAJ HATASI:", kadi_alici, e)

_aktif_odalar = {}

def _kullanici_odada_mi(kadi_alici, oda_kodu):
    kayit = _aktif_odalar.get(str(kadi_alici or "").strip().lower())
    if not kayit:
        return False
    if datetime.now().timestamp() - kayit.get("ts", 0) > 8:
        return False
    return str(kayit.get("oda", "")) == str(oda_kodu or "")

@app.route("/api/aktif_oda_bildir", methods=["POST"])
def aktif_oda_bildir():
    d = request.json or {}
    kadi = str(d.get("kadi", "")).strip().lower()
    oda = str(d.get("oda_kodu", "")).strip()
    if kadi:
        if oda:
            _aktif_odalar[kadi] = {"oda": oda, "ts": datetime.now().timestamp()}
        else:
            _aktif_odalar.pop(kadi, None)
    return jsonify({"ok": True})

@app.route("/api/fcm_kaydet", methods=["POST"])
def fcm_kaydet():
    d = request.json
    kadi = d.get("kadi", "").strip().lower()
    token = d.get("token", "").strip()
    if kadi and token:
        conn = db_baglan()
        c = conn.cursor()
        c.execute("INSERT INTO fcm_tokenlar (kadi, token) VALUES (%s, %s) ON CONFLICT (kadi) DO UPDATE SET token = EXCLUDED.token", (kadi, token))
        conn.commit()
        conn.close()
    return jsonify({"ok": True})

def fcm_uyandirma_gonder(hedef_kadilar, arayan_etiket, tur, oda, cagri_id, arayan_kadi):
    if not firebase_admin._apps or not hedef_kadilar:
        return
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kadi, token FROM fcm_tokenlar WHERE LOWER(kadi) = ANY(%s)", ([k.lower() for k in hedef_kadilar],))
    kayitlar = c.fetchall()
    conn.close()
    baslik = f"📹 {arayan_etiket} Goruntulu Ariyor..." if tur == "goruntulu" else f"📞 {arayan_etiket} Ariyor..."
    for k_alici, tok in kayitlar:
        try:
            msg = messaging.Message(
                data={
                    "tip": "gelen_arama",
                    "baslik": baslik,
                    "metin": "Cevaplamak icin dokunun",
                    "oda_kodu": str(oda),
                    "arayan_kadi": str(arayan_kadi),
                    "arayan_etiket": str(arayan_etiket),
                    "tur": str(tur),
                    "cagri_id": str(cagri_id)
                },
                android=messaging.AndroidConfig(
                    priority="high",
                    ttl=timedelta(seconds=30)
                ),
                token=tok
            )
            messaging.send(msg)
        except Exception:
            pass

def fcm_iptal_gonder(hedef_kadilar, oda):
    if not firebase_admin._apps or not hedef_kadilar:
        return
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kadi, token FROM fcm_tokenlar WHERE LOWER(kadi) = ANY(%s)", ([k.lower() for k in hedef_kadilar if k],))
    kayitlar = c.fetchall()
    conn.close()
    for k_alici, tok in kayitlar:
        try:
            msg = messaging.Message(
                data={"tip": "arama_iptal", "oda_kodu": str(oda)},
                android=messaging.AndroidConfig(priority="high", ttl=timedelta(seconds=10)),
                token=tok
            )
            messaging.send(msg)
        except Exception:
            pass

def push_arama_bildirimi_at(oda, arayan_kadi, arayan_etiket, tur, cagri_id, hedef_kadi=""):
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('vapid_private', 'vapid_public')")
    anahtarlar = dict(c.fetchall())
    if hedef_kadi:
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE LOWER(kadi) = LOWER(%s)", (hedef_kadi.strip(),))
    elif oda.startswith("ozel_"):
        parcalar = [p for p in oda.replace("ozel_", "", 1).split("_") if p != arayan_kadi]
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi = ANY(%s)", (parcalar,))
    else:
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi != %s", (arayan_kadi,))
    aboneler = c.fetchall()
    conn.close()
    fcm_hedefler = [hedef_kadi] if hedef_kadi else ([p for p in oda.replace("ozel_", "", 1).split("_") if p != arayan_kadi] if oda.startswith("ozel_") else [a[0] for a in aboneler])
    fcm_uyandirma_gonder(fcm_hedefler, arayan_etiket, tur, oda, cagri_id, arayan_kadi)

    baslik = f"📹 {arayan_etiket} Goruntulu Ariyor..." if tur == "goruntulu" else f"📞 {arayan_etiket} Ariyor..."
    for kadi_alici, ab_json in aboneler:
        try:
            veri = json.dumps({
                "tip": "gelen_arama",
                "baslik": baslik,
                "metin": "Cevaplamak icin dokunun",
                "oda_kodu": oda,
                "oda_adi": arayan_etiket,
                "alici_kadi": kadi_alici,
                "arayan_kadi": arayan_kadi,
                "arayan_etiket": arayan_etiket,
                "tur": tur,
                "cagri_id": cagri_id
            })
            webpush(
                subscription_info=json.loads(ab_json),
                data=veri,
                vapid_private_key=anahtarlar["vapid_private"],
                vapid_claims={"sub": "mailto:destek@haseha.app"},
                ttl=30,
                headers={"Urgency": "high"}
            )
        except Exception as e:
            print("ARAMA PUSH HATASI:", kadi_alici, e)

@app.route("/api/push_test", methods=["POST"])
def push_test():
    kadi = request.json.get("kadi", "").strip().lower()
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('vapid_private', 'vapid_public')")
    anahtarlar = dict(c.fetchall())
    c.execute("SELECT abonelik_json FROM push_abonelikler WHERE kadi=%s", (kadi,))
    row = c.fetchone()
    conn.close()
    try:
        webpush(subscription_info=json.loads(row[0]), data=json.dumps({"baslik": "🔔 Test Basarili!", "metin": "Uygulama kapaliyken de bildirimler calisiyor.", "oda_kodu": "genel", "oda_adi": "Genel"}), vapid_private_key=anahtarlar["vapid_private"], vapid_claims={"sub": "mailto:destek@haseha.app"})
        return jsonify({"mesaj": "BASARILI: Google Push sunucusuna bildirim iletildi!"})
    except Exception as e:
        return jsonify({"mesaj": f"SUNUCU HATASI: {e}"})
@app.route("/api/rehber_kontrol", methods=["POST"])
def rehber_kontrol():
    veri = request.json or {}
    isteyen = veri.get("isteyen_kadi", "").strip().lower()
    ham_tel = veri.get("telefon", "")
    rakamlar = "".join(ch for ch in str(ham_tel) if ch.isdigit())
    if len(rakamlar) < 10:
        return jsonify({"bulundu": False})
    son10 = rakamlar[-10:]
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kullanici_adi, gorunen_ad, unvan, telefon FROM kullanicilar WHERE telefon IS NOT NULL AND telefon != ''")
    satirlar = c.fetchall()
    hedef = None
    for s in satirlar:
        k_rakam = "".join(ch for ch in str(s[3] or "") if ch.isdigit())
        if len(k_rakam) >= 10 and k_rakam[-10:] == son10:
            hedef = s
            break
    if not hedef:
        conn.close()
        return jsonify({"bulundu": False})
    hedef_kadi = hedef[0].strip().lower()
    etiket = f"{hedef[2]} {hedef[1]}".strip() if hedef[2] else (hedef[1] or hedef_kadi)
    sirali = sorted([isteyen, hedef_kadi])
    oda_kodu = f"ozel_{sirali[0]}_{sirali[1]}"
    c.execute("INSERT INTO odalar (oda_kodu, oda_adi, tur, gizli_sifre) VALUES (%s, %s, 'ozel', '') ON CONFLICT (oda_kodu) DO NOTHING", (oda_kodu, etiket))
    conn.commit()
    conn.close()
    return jsonify({
        "bulundu": True,
        "kadi": hedef_kadi,
        "etiket": etiket,
        "oda_kodu": oda_kodu
    })
@app.route("/api/cagri-sonlandir", methods=["POST"])
def api_cagri_sonlandir():
    veri = request.get_json(silent=True) or {}
    cagri_id = str(veri.get("cagri_id", ""))
    oda = str(veri.get("oda_kodu", ""))
    hedef_kadi = str(veri.get("hedef_kadi", "")).strip()
    reddeden = str(veri.get("reddeden_etiket", "")).strip()
    if oda:
        aktif_cagrilar.pop(oda, None)
    paket = json.dumps({
        "tip": "arama_bitti" if not reddeden else "arama_red",
        "cagri_id": cagri_id,
        "oda_kodu": oda,
        "hedef_kadi": hedef_kadi,
        "reddeden_etiket": reddeden or "Karsi taraf",
        "sebep": str(veri.get("sebep", "")).strip()
    })
    for istemci in list(bagli_istemciler.keys()):

        try:
            istemci.send(paket)
        except Exception:
            bagli_istemciler.pop(istemci, None)
    if hedef_kadi:
        threading.Thread(target=fcm_iptal_gonder, args=((hedef_kadi,), oda), daemon=True).start()
    return jsonify({"ok": True})

@app.route("/api/profil_foto_yukle", methods=["POST"])
def api_profil_foto_yukle():
    if "dosya" not in request.files:
        return jsonify({"ok": False, "mesaj": "Fotoğraf seçilmedi."})
    f = request.files["dosya"]
    kadi = str(request.form.get("kadi", "")).strip().lower()
    if not f.filename or not kadi:
        return jsonify({"ok": False, "mesaj": "Eksik bilgi."})
    ext = os.path.splitext(f.filename)[1].lower() or ".jpg"
    dosya_adi = f"profil_{kadi}_{int(time.time())}{ext}"
    f.save(os.path.join(app.config["UPLOAD_FOLDER"], dosya_adi))
    return jsonify({"ok": True, "profil_foto": f"/uploads/{dosya_adi}"})

@app.route("/api/hesap_sil", methods=["POST"])
def api_hesap_sil():
    veri = request.json or {}
    kadi = str(veri.get("kadi", "")).strip().lower()
    if not kadi:
        return jsonify({"ok": False, "mesaj": "Kullanıcı bulunamadı."})
    conn = db_baglan()
    c = conn.cursor()
    c.execute("DELETE FROM kullanicilar WHERE LOWER(kullanici_adi)=%s", (kadi,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "mesaj": "Hesabınız kalıcı olarak silindi."})

@app.route("/api/apk_yukle", methods=["POST"])
def api_apk_yukle():
    try:
        os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
        hedef_yol = os.path.join(app.config["UPLOAD_FOLDER"], "Postaci_HaSeHa_Guncel.apk")
        parca_no = request.form.get("parca_no")
        toplam_parca = request.form.get("toplam_parca")
        if parca_no is not None and toplam_parca is not None:
            p_no = int(parca_no)
            t_parca = int(toplam_parca)
            f = request.files.get("dosya")
            if not f:
                return jsonify({"ok": False, "mesaj": "Parça verisi alınamadı."})
            gecici_yol = hedef_yol + ".part"
            mod = "wb" if p_no == 0 else "ab"
            with open(gecici_yol, mod) as out:
                out.write(f.read())
            if p_no + 1 >= t_parca:
                if os.path.exists(hedef_yol):
                    os.remove(hedef_yol)
                os.replace(gecici_yol, hedef_yol)
                return jsonify({
                    "ok": True,
                    "tamamlandi": True,
                    "mesaj": "APK sunucuya yüklendi, artık herkese engelsiz gönderilebilir.",
                    "kur_link": request.host_url.rstrip("/") + "/kur"
                })
            return jsonify({"ok": True, "tamamlandi": False, "parca": p_no + 1})

        if "dosya" not in request.files:
            return jsonify({"ok": False, "mesaj": "APK dosyası seçilmedi."})
        f = request.files["dosya"]
        if not f.filename or not f.filename.lower().endswith(".apk"):
            return jsonify({"ok": False, "mesaj": "Lütfen geçerli bir .apk dosyası seçin."})
        f.save(hedef_yol)
        return jsonify({
            "ok": True,
            "tamamlandi": True,
            "mesaj": "APK sunucuya yüklendi, artık herkese engelsiz gönderilebilir.",
            "kur_link": request.host_url.rstrip("/") + "/kur"
        })
    except Exception as e:
        return jsonify({"ok": False, "mesaj": f"Sunucu kayıt hatası: {str(e)}"})

@app.route("/paket-indir")
def paket_indir():
    apk_yol = os.path.join(app.config["UPLOAD_FOLDER"], "Postaci_HaSeHa_Guncel.apk")
    if not os.path.exists(apk_yol):
        return "Henuz sunucuya yuklenmis bir APK paketi bulunmuyor.", 404
    resp = send_from_directory(
        app.config["UPLOAD_FOLDER"],
        "Postaci_HaSeHa_Guncel.apk",
        as_attachment=True,
        download_name="Postaci_HaSeHa.apk",
        mimetype="application/octet-stream"
    )
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    return resp

@app.route("/kur")
def uygulama_kur_sayfasi():
    apk_yol = os.path.join(app.config["UPLOAD_FOLDER"], "Postaci_HaSeHa_Guncel.apk")
    apk_hazir = os.path.exists(apk_yol)
    host_sade = request.host
    return f"""<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Postacı HaSeHa - Kurulum</title>
  <style>
    body {{ font-family: Arial, sans-serif; background: #ece5dd; margin: 0; padding: 20px; display: flex; align-items: center; justify-content: center; min-height: 100vh; }}
    .kutu {{ background: #fff; border-radius: 16px; padding: 26px 22px; max-width: 380px; width: 100%; text-align: center; box-shadow: 0 6px 20px rgba(0,0,0,0.12); }}
    .btn {{ display: block; background: #00897b; color: #fff; text-decoration: none; font-weight: bold; padding: 15px; border-radius: 10px; font-size: 16px; margin-top: 16px; }}
    .alt {{ font-size: 12px; color: #666; margin-top: 14px; line-height: 1.4; }}
  </style>
</head>
<body>
  <div class="kutu">
    <div style="font-size:44px;">📲</div>
    <h2 style="margin:8px 0 4px; color:#075e54;">Postacı HaSeHa</h2>
    <p style="color:#444; font-size:14px; margin:0 0 10px;">Android Kurulum Paketi Hazır</p>
    {"<a id='indir-btn' class='btn' href='/paket-indir'>⬇️ Hemen İndir ve Kur</a>" if apk_hazir else "<p style='color:#c62828; font-weight:bold;'>Henüz APK dosyası yüklenmemiş.</p>"}
    <div class="alt">İndirme otomatik başlamazsa yukarıdaki yeşil butona dokunun. İndikten sonra bildirim çubuğundan dokunup <b>Yükle</b> deyin.</div>
  </div>
  <script>
    (function() {{
      var ua = navigator.userAgent || "";
      var apkVar = {"true" if apk_hazir else "false"};
      if (!apkVar) return;
      if (/Android/i.test(ua) && /wv|FBAN|FBAV|Instagram|WhatsApp/i.test(ua)) {{
        window.location.href = "intent://{host_sade}/paket-indir#Intent;scheme=https;package=com.android.chrome;end";
      }} else {{
        setTimeout(function() {{ window.location.href = "/paket-indir"; }}, 400);
      }}
    }})();
  </script>
</body>
</html>"""


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)

