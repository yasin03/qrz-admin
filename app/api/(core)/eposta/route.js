// E-posta API'si: şablon yönetimi (sadece ADMIN), gönderim penceresi
// (hazırlık / önizleme / gönder) ve gönderim geçmişi.
// SP'ler: /sql/eposta.sql · Çekirdek: lib/eposta/ · Plan: .claude/eposta-yapilacaklar.md
//
// Çok adımlı tipler (şablon doldurma, PDF, SMTP) `query` + `map` yerine
// `calistir(p)` ile tanımlanır; hata eşlemesi diğer route'larla aynıdır.
import { NextResponse } from "next/server";
import { ExecuteQueryRecordsets } from "@/lib/db";
import { ok, fail, withSession } from "@/lib/api-session";
import { KULLANICI_TIPI } from "@/lib/roles";
import { EpostaGonderimHatasi, epostaGonder } from "@/lib/eposta/gonder";
import { EPOSTA_ISLEYICILERI } from "@/lib/eposta/isleyiciler";
import { bilinmeyenDegiskenler, epostaOlayMi, ornekVeri } from "@/lib/eposta/olaylar";
import { epostaOlustur, kullaniciEpostaBilgisi, sablonOnizle } from "@/lib/eposta/olustur";
import { GecersizIstek, SP_HATA, bos, exec, ilk, opt, sqlBitN, sqlInt, sqlNStr, sqlStr } from "@/lib/sql";
import { yenilemeHatirlatmalariniGonder } from "@/modules/crm/eposta/yenileme";

/* ------------------------------------------------------------------ */
/* Yetki ve doğrulama                                                  */
/* ------------------------------------------------------------------ */

const { ADMIN, BAYI } = KULLANICI_TIPI;

// Olayı gönderebilecek kullanıcı tipleri (ilgili modülün rolleriyle aynı;
// CRM: modules/registry.ts → ADMIN, BAYI).
const OLAY_ROLLERI = {
  TEKLIF_GONDER: [ADMIN, BAYI],
  HESAP_EKSTRESI: [ADMIN, BAYI],
};

const adminMi = (session) => session.user.IDKullaniciTip === ADMIN;

/** Şablon ekranındaki olay kodu (CERCEVE dahil). */
function olayAl(v) {
  if (!epostaOlayMi(v)) throw new GecersizIstek("Geçersiz olay.");
  return v;
}

/** Gönderilebilir olay + kullanıcının yetkisi. */
function gonderimOlayiAl(v, session) {
  const olay = olayAl(v);
  const isleyici = EPOSTA_ISLEYICILERI[olay];
  if (!isleyici) throw new GecersizIstek("Bu olay için e-posta gönderilemez.");
  if (!OLAY_ROLLERI[olay]?.includes(session.user.IDKullaniciTip)) {
    throw new YetkiYok("Bu e-postayı göndermeye yetkiniz yok.");
  }
  return { olay, isleyici };
}

class YetkiYok extends Error {}

const metinUzunluk = (v, alan, max) => {
  if (!bos(v) && String(v).length > max) {
    throw new GecersizIstek(`${alan} en fazla ${max} karakter olabilir.`);
  }
};

// Otomasyon kuralı: gün -365..365, ad zorunlu.
function otomasyonDogrula(p) {
  if (bos(String(p.Ad ?? "").trim())) throw new GecersizIstek("Kural adı zorunlu.");
  metinUzunluk(p.Ad, "Kural adı", 100);
  const gun = Number(p.GunFarki);
  if (!Number.isInteger(gun) || gun < -365 || gun > 365) {
    throw new GecersizIstek("Gün -365 ile 365 arasında tam sayı olmalı.");
  }
}

function sablonDogrula(p) {
  if (bos(String(p.Ad ?? "").trim())) throw new GecersizIstek("Şablon adı zorunlu.");
  metinUzunluk(p.Ad, "Şablon adı", 100);
  metinUzunluk(p.Konu, "Konu", 300);
  if (bos(String(p.Govde ?? "").trim())) throw new GecersizIstek("Şablon gövdesi zorunlu.");
  metinUzunluk(p.Govde, "Şablon gövdesi", 500_000);
}

const EPOSTA = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const EN_FAZLA_ALICI = 10;

/** "a@x.com, b@y.com; c@z.com" → ["a@x.com", ...]. Hatalı adres → GecersizIstek. */
function adresler(v, alan, { zorunlu = false } = {}) {
  const liste = String(v ?? "")
    .split(/[,;\s]+/)
    .map((a) => a.trim())
    .filter(Boolean);
  if (zorunlu && !liste.length) throw new GecersizIstek(`${alan} zorunlu.`);
  if (liste.length > EN_FAZLA_ALICI) throw new GecersizIstek(`${alan} en fazla ${EN_FAZLA_ALICI} adres olabilir.`);
  const hatali = liste.find((a) => !EPOSTA.test(a));
  if (hatali) throw new GecersizIstek(`Geçersiz e-posta adresi: ${hatali}`);
  return [...new Set(liste)];
}

/** Ekranda önizleme: gömülü logo (cid:logo) tarayıcıda görünmez, public adresiyle değiştirilir. */
const onizlemeHtml = (html) => html.replaceAll("cid:logo", "/logos/logo-pri.png");

/** Olay işleyicisinin parametreleri (ör. { IDCrmTeklif }) ayrı nesnede gelir. */
const olayParametreleri = (p) =>
  p.Parametreler && typeof p.Parametreler === "object" && !Array.isArray(p.Parametreler) ? p.Parametreler : {};

async function kaynakHazirla(p, session) {
  const { olay, isleyici } = gonderimOlayiAl(p.OlayKodu, session);
  const kaynak = await isleyici.hazirla({
    IDSirket: session.user.IDSirket,
    IDKullanici: session.user.IDKullanici,
    params: olayParametreleri(p),
  });
  return { olay, kaynak };
}

/* ------------------------------------------------------------------ */
/* Sorgu tipleri                                                       */
/* `admin: true` → sadece ADMIN (şablon yönetimi).                     */
/* IDKullanici ve IDSirket her zaman session'dan gelir.                */
/* ------------------------------------------------------------------ */

const queryTypes = {
  /* ---------------- Şablon yönetimi (ADMIN) ---------------- */

  // Sistem şablonları (gövde dahil). OlayKodu boş → hepsi.
  SELECT_SABLON_LIST: {
    admin: true,
    zorunlu: [],
    dogrula: (p) => !bos(p.OlayKodu) && olayAl(p.OlayKodu),
    query: (p) => exec("EpostaSablon_SELECT", { OlayKodu: sqlStr(p.OlayKodu) }),
    map: (rs) => rs[0] ?? [],
  },

  // Olayın ilk şablonu otomatik varsayılan olur.
  INSERT_SABLON: {
    admin: true,
    zorunlu: ["OlayKodu", "Ad", "Konu", "Govde"],
    dogrula: (p) => {
      olayAl(p.OlayKodu);
      sablonDogrula(p);
    },
    query: (p) =>
      exec("EpostaSablon_INSERT", {
        IDKullanici: sqlInt(p.IDKullanici),
        OlayKodu: sqlStr(p.OlayKodu),
        Ad: sqlNStr(String(p.Ad).trim()),
        Konu: sqlNStr(p.Konu),
        Govde: sqlNStr(p.Govde),
        CerceveKullan: opt(p, "CerceveKullan", sqlBitN),
        Aktif: opt(p, "Aktif", sqlBitN),
      }),
    map: (rs) => ({ IDEpostaSablon: ilk(rs)?.IDEpostaSablon ?? null }),
  },

  // Olay değiştirilemez. Varsayılan şablon pasif yapılamaz (SP 50003).
  UPDATE_SABLON: {
    admin: true,
    zorunlu: ["IDEpostaSablon", "Ad", "Konu", "Govde"],
    dogrula: sablonDogrula,
    query: (p) =>
      exec("EpostaSablon_UPDATE_ByID", {
        IDEpostaSablon: sqlInt(p.IDEpostaSablon),
        IDKullanici: sqlInt(p.IDKullanici),
        Ad: sqlNStr(String(p.Ad).trim()),
        Konu: sqlNStr(p.Konu),
        Govde: sqlNStr(p.Govde),
        CerceveKullan: opt(p, "CerceveKullan", sqlBitN),
        Aktif: opt(p, "Aktif", sqlBitN),
      }),
    map: () => ({ success: true }),
  },

  UPDATE_SABLON_VARSAYILAN: {
    admin: true,
    zorunlu: ["IDEpostaSablon"],
    query: (p) =>
      exec("EpostaSablon_UPDATE_Varsayilan", {
        IDEpostaSablon: sqlInt(p.IDEpostaSablon),
        IDKullanici: sqlInt(p.IDKullanici),
      }),
    map: () => ({ success: true }),
  },

  // Varsayılan şablon silinemez (SP 50003). Geçmiş gönderimler korunur.
  DELETE_SABLON: {
    admin: true,
    zorunlu: ["IDEpostaSablon"],
    query: (p) => exec("EpostaSablon_DELETE_ByID", { IDEpostaSablon: sqlInt(p.IDEpostaSablon) }),
    map: () => ({ success: true }),
  },

  // Kaydedilmemiş şablonu örnek veriyle doldurur.
  // Döner: { Konu, Html, BilinmeyenDegiskenler }
  SELECT_SABLON_ONIZLEME: {
    admin: true,
    zorunlu: ["OlayKodu"],
    calistir: async (p) => {
      const olay = olayAl(p.OlayKodu);
      const sablon = { Konu: String(p.Konu ?? ""), Govde: String(p.Govde ?? ""), CerceveKullan: p.CerceveKullan !== false };
      const dolu = await sablonOnizle({ olay, sablon, veri: ornekVeri(olay) });
      return {
        Konu: dolu.konu,
        Html: onizlemeHtml(dolu.html),
        BilinmeyenDegiskenler: bilinmeyenDegiskenler(olay, sablon.Konu, sablon.Govde),
      };
    },
  },

  // Kaydedilmemiş şablonu örnek veriyle kullanıcının kendi adresine gönderir.
  INSERT_SABLON_TEST: {
    admin: true,
    zorunlu: ["OlayKodu"],
    calistir: async (p) => {
      const olay = olayAl(p.OlayKodu);
      const ben = await kullaniciEpostaBilgisi(p.IDKullanici);
      if (!ben.eposta) throw new GecersizIstek("Kullanıcı kaydınızda e-posta adresi yok.");
      const sablon = { Konu: String(p.Konu ?? ""), Govde: String(p.Govde ?? ""), CerceveKullan: p.CerceveKullan !== false };
      const dolu = await sablonOnizle({ olay, sablon, veri: ornekVeri(olay) });
      await epostaGonder({
        IDSirket: p.IDSirket,
        IDKullanici: p.IDKullanici,
        olay,
        IDEpostaSablon: null,
        kaynak: "EpostaSablonTest",
        kaynakId: p.IDEpostaSablon ?? null,
        alici: [ben.eposta],
        konu: `[TEST] ${dolu.konu}`,
        html: dolu.html,
        metin: dolu.metin,
      });
      return { Alici: ben.eposta };
    },
  },

  /* ---------------- Otomasyon kuralları (ADMIN) ---------------- */

  // Kurallar (bitişe göre sıralı). OlayKodu boş → hepsi.
  SELECT_OTOMASYON_LIST: {
    admin: true,
    zorunlu: [],
    query: (p) => exec("EpostaOtomasyon_SELECT", { OlayKodu: sqlStr(p.OlayKodu) }),
    map: (rs) => rs[0] ?? [],
  },

  // IDEpostaSablon boş → olayın varsayılan şablonu.
  INSERT_OTOMASYON: {
    admin: true,
    zorunlu: ["OlayKodu", "Ad", "GunFarki"],
    dogrula: (p) => {
      olayAl(p.OlayKodu);
      otomasyonDogrula(p);
    },
    query: (p) =>
      exec("EpostaOtomasyon_INSERT", {
        IDKullanici: sqlInt(p.IDKullanici),
        OlayKodu: sqlStr(p.OlayKodu),
        Ad: sqlNStr(String(p.Ad).trim()),
        GunFarki: sqlInt(p.GunFarki),
        IDEpostaSablon: sqlInt(p.IDEpostaSablon),
        Aktif: opt(p, "Aktif", sqlBitN),
      }),
    map: (rs) => ({ IDEpostaOtomasyon: ilk(rs)?.IDEpostaOtomasyon ?? null }),
  },

  UPDATE_OTOMASYON: {
    admin: true,
    zorunlu: ["IDEpostaOtomasyon", "Ad", "GunFarki"],
    dogrula: otomasyonDogrula,
    query: (p) =>
      exec("EpostaOtomasyon_UPDATE_ByID", {
        IDEpostaOtomasyon: sqlInt(p.IDEpostaOtomasyon),
        IDKullanici: sqlInt(p.IDKullanici),
        Ad: sqlNStr(String(p.Ad).trim()),
        GunFarki: sqlInt(p.GunFarki),
        IDEpostaSablon: sqlInt(p.IDEpostaSablon),
        Aktif: opt(p, "Aktif", sqlBitN),
      }),
    map: () => ({ success: true }),
  },

  DELETE_OTOMASYON: {
    admin: true,
    zorunlu: ["IDEpostaOtomasyon"],
    query: (p) => exec("EpostaOtomasyon_DELETE_ByID", { IDEpostaOtomasyon: sqlInt(p.IDEpostaOtomasyon) }),
    map: () => ({ success: true }),
  },

  // Oturumdaki şirket için bugünkü yenileme hatırlatmaları.
  // Deneme true → gönderilmez, sadece liste (kimlere, hangi kuralla).
  // Zamanlanmış çalışma: app/api/(global)/eposta-is.
  INSERT_OTOMASYON_CALISTIR: {
    admin: true,
    zorunlu: [],
    calistir: (p) =>
      yenilemeHatirlatmalariniGonder({ IDSirket: p.IDSirket, deneme: p.Deneme !== false }),
  },

  /* ---------------- Gönderim penceresi ---------------- */

  // Pencere açılırken: varsayılan alıcı, ek adları, olayın aktif şablonları.
  // Parametreler: olaya göre (TEKLIF_GONDER → { IDCrmTeklif },
  // HESAP_EKSTRESI → { IDCrmKisi, Baslangic, Bitis }).
  SELECT_GONDERIM_HAZIRLIK: {
    zorunlu: ["OlayKodu"],
    calistir: async (p, session) => {
      const { olay, kaynak } = await kaynakHazirla(p, session);
      const rs = await ExecuteQueryRecordsets(exec("EpostaSablon_SELECT", { OlayKodu: sqlStr(olay) }));
      return {
        VarsayilanAlici: kaynak.varsayilanAlici,
        EkAdlari: kaynak.ekAdlari,
        Sablonlar: (rs[0] ?? [])
          .filter((s) => s.Aktif)
          .map((s) => ({ IDEpostaSablon: s.IDEpostaSablon, Ad: s.Ad, Varsayilan: !!s.Varsayilan })),
      };
    },
  },

  // Gerçek veriyle doldurulmuş mail (PDF üretilmez). Döner: { Konu, Html, SablonAdi }
  SELECT_GONDERIM_ONIZLEME: {
    zorunlu: ["OlayKodu"],
    calistir: async (p, session) => {
      metinUzunluk(p.Mesaj, "Mesaj", 5000);
      const { olay, kaynak } = await kaynakHazirla(p, session);
      const ben = await kullaniciEpostaBilgisi(p.IDKullanici);
      const eposta = await epostaOlustur({
        IDSirket: p.IDSirket,
        olay,
        IDEpostaSablon: p.IDEpostaSablon,
        veri: kaynak.veri,
        gonderenAdi: ben.ad,
        mesaj: p.Mesaj,
      });
      return { Konu: eposta.konu, Html: onizlemeHtml(eposta.html), SablonAdi: eposta.SablonAdi };
    },
  },

  // Gönderir; başarılıysa olayın sonrasındaki işi yapar (ör. teklif →
  // Gönderildi, aktivite). Reply-To: gönderen kullanıcının e-postası.
  // Konu boşsa şablondan. Döner: { IDEpostaLog }
  INSERT_GONDERIM: {
    zorunlu: ["OlayKodu", "Alici"],
    calistir: async (p, session) => {
      const alici = adresler(p.Alici, "Alıcı", { zorunlu: true });
      const cc = adresler(p.Cc, "Bilgi (CC)");
      metinUzunluk(p.Konu, "Konu", 300);
      metinUzunluk(p.Mesaj, "Mesaj", 5000);

      const { olay, kaynak } = await kaynakHazirla(p, session);
      const ben = await kullaniciEpostaBilgisi(p.IDKullanici);
      const eposta = await epostaOlustur({
        IDSirket: p.IDSirket,
        olay,
        IDEpostaSablon: p.IDEpostaSablon,
        veri: kaynak.veri,
        gonderenAdi: ben.ad,
        mesaj: p.Mesaj,
        konu: p.Konu,
      });
      const sonuc = await epostaGonder({
        IDSirket: p.IDSirket,
        IDKullanici: p.IDKullanici,
        olay,
        IDEpostaSablon: eposta.IDEpostaSablon,
        kaynak: kaynak.kaynak,
        kaynakId: kaynak.kaynakId,
        alici,
        cc,
        yanitAdresi: ben.eposta,
        konu: eposta.konu,
        html: eposta.html,
        metin: eposta.metin,
        ekler: await kaynak.ekler(),
      });

      // Mail gitti; sonraki iş (durum / aktivite) başarısız olursa gönderimi
      // hata saymayız, sadece loglarız (kullanıcı tekrar gönderip mükerrer mail atmasın).
      try {
        await kaynak.sonrasinda?.(alici);
      } catch (err) {
        console.error("E-posta sonrası işlem başarısız:", err);
      }
      return { IDEpostaLog: sonuc.IDEpostaLog };
    },
  },

  /* ---------------- Gönderim geçmişi ---------------- */

  // Bir kaydın gönderimleri (en yeni üstte). Kaynak: "CrmTeklif", "CrmKisi" ...
  SELECT_LOG: {
    zorunlu: ["Kaynak", "KaynakID"],
    query: (p) =>
      exec("EpostaLog_SELECT", {
        IDSirket: sqlInt(p.IDSirket),
        Kaynak: sqlStr(p.Kaynak),
        KaynakID: sqlInt(p.KaynakID),
      }),
    map: (rs) => rs[0] ?? [],
  },
};

// SQL Server kısıt ihlalleri (CHECK / FK: 547, UNIQUE: 2627 / 2601) → 400.
const KISIT_HATA = [547, 2601, 2627];

export const POST = withSession(async (request, session) => {
  try {
    const payload = await request.json();
    const { type } = payload;
    const tanim = queryTypes[type];

    if (!tanim) {
      return fail(session.isMobile, "Geçersiz sorgu tipi", 400);
    }

    if (tanim.admin && !adminMi(session)) {
      return fail(session.isMobile, "Bu işlem için yetkiniz yok.", 403, "FORBIDDEN");
    }

    if (bos(session.user.IDSirket)) {
      return fail(
        session.isMobile,
        "Lütfen önce üstten şirket seçimi yapın.",
        400,
        "VALIDATION_ERROR",
      );
    }

    // IDKullanici ve IDSirket client'tan değil, her zaman oturumdan.
    const params = {
      ...(payload.params ?? {}),
      IDKullanici: session.user.IDKullanici,
      IDSirket: session.user.IDSirket,
    };

    const eksik = tanim.zorunlu.filter((k) => bos(params[k]));
    if (eksik.length) {
      return fail(
        session.isMobile,
        `Eksik alan: ${eksik.join(", ")}`,
        400,
        "VALIDATION_ERROR",
      );
    }

    tanim.dogrula?.(params);

    if (tanim.calistir) {
      return ok(session.isMobile, await tanim.calistir(params, session));
    }

    const recordsets = await ExecuteQueryRecordsets(tanim.query(params));
    return ok(session.isMobile, tanim.map(recordsets));
  } catch (err) {
    if (err instanceof GecersizIstek) {
      return fail(session.isMobile, err.message, 400, "VALIDATION_ERROR");
    }

    if (err instanceof YetkiYok) {
      return fail(session.isMobile, err.message, 403, "FORBIDDEN");
    }

    // SMTP hatası: mesaj kullanıcıya gösterilebilir; ayrıntı EpostaLog.Hata'da.
    if (err instanceof EpostaGonderimHatasi) {
      return fail(session.isMobile, err.message, 502, "SMTP_ERROR");
    }

    const spHata = SP_HATA[err?.number];
    if (spHata) {
      return fail(session.isMobile, err.message, spHata[0], spHata[1]);
    }

    if (KISIT_HATA.includes(err?.number)) {
      console.error("API Kısıt Hatası (eposta):", err.message);
      return fail(
        session.isMobile,
        "Gönderilen değerler geçersiz. Lütfen alanları kontrol edin.",
        400,
        "VALIDATION_ERROR",
      );
    }

    console.error("API Error (eposta):", err);

    if (session.isMobile) {
      return fail(
        true,
        "Bir hata oluştu. Lütfen tekrar deneyiniz",
        500,
        "SERVER_ERROR",
      );
    }

    return NextResponse.json(
      {
        message: "Bir hata oluştu. Lütfen tekrar deneyiniz",
        error: err.message,
      },
      { status: 500 },
    );
  }
});
