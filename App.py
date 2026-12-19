import os
import re
import json
import psycopg2
import hashlib
import smtplib
from email.message import EmailMessage
from datetime import datetime
from werkzeug.utils import secure_filename
from flask import Flask, render_template, request, jsonify, send_from_directory
from flask_sock import Sock
import base64
from pywebpush import webpush, WebPushException
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import serialization

app = Flask(__name__)
app.config["SECRET_KEY"] = "mobil-sohbet-2026"
app.config["UPLOAD_FOLDER"] = "uploads"
os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

sock = Sock(app)
bagli_istemciler = {}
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
    c.execute("CREATE TABLE IF NOT EXISTS push_abonelikler (kadi TEXT PRIMARY KEY, abonelik_json TEXT)")
    c.execute("SELECT deger FROM ayarlar WHERE anahtar='vapid_private'")
    if not c.fetchone():
        ozel_anahtar = ec.generate_private_key(ec.SECP256R1())
        priv_bytes = ozel_anahtar.private_numbers().private_value.to_bytes(32, "big")
        pub_bytes = ozel_anahtar.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        priv_b64 = base64.urlsafe_b64encode(priv_bytes).rstrip(b"=").decode("ascii")
        pub_b64 = base64.urlsafe_b64encode(pub_bytes).rstrip(b"=").decode("ascii")
        c.execute("INSERT INTO ayarlar (anahtar, deger) VALUES ('vapid_private', %s), ('vapid_public', %s)", (priv_b64, pub_b64))
    c.execute("INSERT INTO odalar (oda_kodu, oda_adi, tur, gizli_sifre) VALUES ('genel', '📢 Genel Sohbet Odasi', 'genel', '') ON CONFLICT (oda_kodu) DO NOTHING")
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
    aranan_tel = tel_temizle(d.get("telefon", ""))
    if len(aranan_tel) < 10:
        return jsonify({"ok": False, "mesaj": "Lutfen gecerli bir 10 haneli telefon numarasi girin."})
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kullanici_adi, gorunen_ad, unvan FROM kullanicilar WHERE telefon=%s", (aranan_tel,))
    hedef = c.fetchone()
    if not hedef:
        conn.close()
        return jsonify({"ok": True, "kayitli": False})
    hedef_kadi, hedef_ad, hedef_unvan = hedef
    sirali = sorted([benim_kadi, hedef_kadi])
    oda_kodu = f"ozel_{sirali[0]}_{sirali[1]}"
    oda_adi = f"💬 {hedef_ad}"
    c.execute("INSERT INTO odalar (oda_kodu, oda_adi, tur, gizli_sifre) VALUES (%s, %s, 'ozel', '') ON CONFLICT (oda_kodu) DO NOTHING", (oda_kodu, oda_adi))
    c.execute("DELETE FROM gizli_kisiler WHERE sahip_kadi=%s AND gizlenen_kadi=%s", (benim_kadi, hedef_kadi))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "kayitli": True, "oda_kodu": oda_kodu, "oda_adi": oda_adi, "kisi": {"kadi": hedef_kadi, "gorunen_ad": hedef_ad, "unvan": hedef_unvan or ""}})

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
    kadi = request.args.get("kadi", "")
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT kullanici_adi, gorunen_ad, unvan, telefon FROM kullanicilar WHERE kullanici_adi != %s AND kullanici_adi NOT IN (SELECT gizlenen_kadi FROM gizli_kisiler WHERE sahip_kadi=%s) ORDER BY gorunen_ad ASC", (kadi, kadi))
    kisiler = [{"kadi": r[0], "gorunen_ad": r[1], "unvan": r[2] or "", "telefon": r[3] or ""} for r in c.fetchall()]
    c.execute("SELECT oda_kodu, oda_adi, tur, CASE WHEN gizli_sifre != '' THEN 1 ELSE 0 END FROM odalar ORDER BY id ASC")
    odalar = [{"oda_kodu": r[0], "oda_adi": r[1], "tur": r[2], "kilitli": bool(r[3])} for r in c.fetchall()]
    conn.close()
    return jsonify({"kisiler": kisiler, "odalar": odalar})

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
    kod = d.get("oda_kodu", "")
    benim_kadi = d.get("benim_kadi", "").strip().lower()
    if not kod or kod == "genel":
        return jsonify({"ok": False, "mesaj": "Genel sohbet odasi silinemez, ancak icindeki mesajlari basili tutarak silebilirsiniz."})
    conn = db_baglan()
    c = conn.cursor()
    c.execute("DELETE FROM mesajlar WHERE oda_kodu=%s", (kod,))
    if kod.startswith("ozel_") and benim_kadi:
        parcalar = kod.replace("ozel_", "", 1).split("_")
        for p in parcalar:
            if p != benim_kadi:
                c.execute("INSERT INTO gizli_kisiler (sahip_kadi, gizlenen_kadi) VALUES (%s, %s) ON CONFLICT DO NOTHING", (benim_kadi, p))
    else:
        c.execute("DELETE FROM odalar WHERE oda_kodu=%s", (kod,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "mesaj": "Sohbet ve kisi listeden kaldirildi."})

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
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT id, gonderen_kadi, gonderen_etiket, icerik, dosya_adi, dosya_yolu, tarih FROM mesajlar WHERE oda_kodu=%s ORDER BY id ASC LIMIT 200", (oda_kodu,))
    liste = [{"id": r[0], "kadi": r[1], "etiket": r[2], "icerik": r[3], "dosya_adi": r[4], "dosya_yolu": r[5], "tarih": r[6]} for r in c.fetchall()]
    conn.close()
    return jsonify(liste)

@app.route("/api/mesaj_sil", methods=["POST"])
def mesaj_sil():
    d = request.json
    mid = d.get("id")
    oda = d.get("oda_kodu", "")
    conn = db_baglan()
    c = conn.cursor()
    c.execute("DELETE FROM mesajlar WHERE id=%s", (mid,))
    conn.commit()
    conn.close()
    paket = json.dumps({"tip": "mesaj_silindi", "id": mid, "oda_kodu": oda})
    for istemci, istemci_odasi in list(bagli_istemciler.items()):
        if istemci_odasi == oda:
            try:
                istemci.send(paket)
            except Exception:
                pass
    return jsonify({"ok": True})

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
            if veri.get("tip") == "katil":
                bagli_istemciler[ws] = veri.get("oda_kodu")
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
                c.execute("INSERT INTO mesajlar (oda_kodu, gonderen_kadi, gonderen_etiket, icerik, dosya_adi, dosya_yolu, tarih) VALUES (%s, %s, %s, %s, %s, %s, %s) RETURNING id", (oda, kadi, etiket, icerik, dosya_adi, dosya_yolu, tarih))
                mid = c.fetchone()[0]
                conn.commit()
                conn.close()
                push_bildirim_at(oda, kadi, etiket, icerik, dosya_adi)
                paket = json.dumps({"tip": "yeni_mesaj", "id": mid, "oda_kodu": oda, "kadi": kadi, "etiket": etiket, "icerik": icerik, "dosya_adi": dosya_adi, "dosya_yolu": dosya_yolu, "tarih": tarih})
                for istemci, istemci_odasi in list(bagli_istemciler.items()):
                    if istemci_odasi == oda or oda.startswith("ozel_"):
                        try:
                            istemci.send(paket)
                        except Exception:
                            pass
    finally:
        bagli_istemciler.pop(ws, None)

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

def push_bildirim_at(oda, gonderen_kadi, etiket, icerik, dosya_adi):
    conn = db_baglan()
    c = conn.cursor()
    c.execute("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('vapid_private', 'vapid_public')")
    anahtarlar = dict(c.fetchall())
    if oda.startswith("ozel_"):
        parcalar = [p for p in oda.replace("ozel_", "", 1).split("_") if p != gonderen_kadi]
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi = ANY(%s)", (parcalar,))
    else:
        c.execute("SELECT kadi, abonelik_json FROM push_abonelikler WHERE kadi != %s", (gonderen_kadi,))
    aboneler = c.fetchall()
    conn.close()
    if not aboneler or "vapid_private" not in anahtarlar:
        return
    vapid_obj = Vapid.from_raw(anahtarlar["vapid_private"].encode("utf-8"))
    veri = json.dumps({"baslik": f"💬 {etiket}", "metin": icerik or f"📎 {dosya_adi}", "oda_kodu": oda, "oda_adi": etiket})
    for kadi_alici, ab_json in aboneler:
        try:
            webpush(subscription_info=json.loads(ab_json), data=veri, vapid_private_key=vapid_obj, vapid_claims={"sub": "mailto:destek@haseha.app"})
        except Exception as e:
            print("PUSH HATASI:", kadi_alici, e)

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
    if not row:
        return jsonify({"mesaj": "HATA: Telefon aboneligi veritabaninda kayitli degil!"})
    try:
        vapid_obj = Vapid.from_raw(anahtarlar["vapid_private"].encode("utf-8"))
        webpush(subscription_info=json.loads(row[0]), data=json.dumps({"baslik": "🔔 Test Basarili!", "metin": "Uygulama kapaliyken de bildirimler calisiyor.", "oda_kodu": "genel", "oda_adi": "Genel"}), vapid_private_key=vapid_obj, vapid_claims={"sub": "mailto:destek@haseha.app"})
        return jsonify({"mesaj": "BASARILI: Google Push sunucusuna bildirim iletildi!"})
    except Exception as e:
        return jsonify({"mesaj": f"SUNUCU HATASI: {e}"})
    try:
        priv_b64 = anahtarlar["vapid_private"]
        pad = "=" * ((4 - len(priv_b64) % 4) % 4)
        priv_int = int.from_bytes(base64.urlsafe_b64decode(priv_b64 + pad), "big")
        ec_key = ec.derive_private_key(priv_int, ec.SECP256R1())
        pem_key = ec_key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.TraditionalOpenSSL, serialization.NoEncryption()).decode("utf-8")
        webpush(subscription_info=json.loads(row[0]), data=json.dumps({"baslik": "🔔 Test Basarili!", "metin": "Uygulama kapaliyken de bildirimler calisiyor.", "oda_kodu": "genel", "oda_adi": "Genel"}), vapid_private_key=pem_key, vapid_claims={"sub": "mailto:destek@haseha.app"})
        return jsonify({"mesaj": "BASARILI: Google Push sunucusuna bildirim iletildi!"})
    except Exception as e:
        return jsonify({"mesaj": f"SUNUCU HATASI: {e}"})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)
