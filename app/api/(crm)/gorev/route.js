// CRM görevler API'si: projeler, görevler, checklist, yorumlar ve belgeler.
// SP'ler: /sql/crm_gorev.sql
// Görevler CRM kişisine bağlı değildir (ekibin genel proje görevleri).
//
// Proje Durum : 0 Aktif, 1 Arşiv
// Görev Durum : 0 Yapılacak, 1 Devam ediyor, 2 Test, 3 Tamamlandı, 4 İptal
// Oncelik     : 1 Düşük, 2 Orta, 3 Yüksek
//
// Sorumlular ve maddeler DB'de JSON kolondur; okurken burada parse edilir.
// Belgeler base64 gelir; SP varbinary'ye çevirir. İçerik sadece SELECT_DOSYA ile döner.
import { NextResponse } from "next/server";
import { ExecuteQueryRecordsets } from "@/lib/db";
import { ok, fail, withSession } from "@/lib/api-session";
import {
  GecersizIstek,
  SP_HATA,
  bos,
  exec,
  ilk,
  sayi,
  sqlBit,
  sqlDate,
  sqlInt,
  sqlNStr,
  sqlStr,
} from "@/lib/sql";

/* ------------------------------------------------------------------ */
/* Sabitler ve doğrulama                                               */
/* ------------------------------------------------------------------ */

const PROJE_DURUMLARI = [0, 1];
const GOREV_DURUMLARI = [0, 1, 2, 3, 4];
const ONCELIKLER = [1, 2, 3];
const KAPSAMLAR = [1, 2]; // 1 Bana atananlar, 2 Oluşturduklarım
const HATIRLATMA_KANALLARI = [1, 2, 3];

// Destek ile aynı sınırlar (modules/core/components/destek/destek-options.ts).
const MAX_DOSYA_SAYISI = 5;
const MAX_DOSYA_BOYUTU = 10 * 1024 * 1024;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
const RENK = /^#[0-9A-Fa-f]{6}$/;

const metinUzunluk = (v, alan, max) => {
  if (!bos(v) && String(v).length > max) {
    throw new GecersizIstek(`${alan} en fazla ${max} karakter olabilir.`);
  }
};

const listedenMi = (v, liste, mesaj) => {
  if (!bos(v) && !liste.includes(Number(v))) throw new GecersizIstek(mesaj);
};

/** Sorumlu ID dizisi → '[3,7]'. En az bir geçerli tam sayı olmalı. */
function sorumlularJson(v) {
  if (!Array.isArray(v)) throw new GecersizIstek("Sorumlu listesi dizi olmalı.");
  const idler = [...new Set(v.map(Number))];
  if (idler.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw new GecersizIstek("Geçersiz sorumlu.");
  }
  if (!idler.length) throw new GecersizIstek("En az bir sorumlu seçilmeli.");
  return sqlNStr(JSON.stringify(idler));
}

/** Checklist → '[{"Metin","Tamam"}]'. Boş metinli maddeler atılır; liste boşsa NULL. */
function maddelerJson(v) {
  if (bos(v)) return "NULL";
  if (!Array.isArray(v)) throw new GecersizIstek("Madde listesi dizi olmalı.");
  if (v.length > 100) throw new GecersizIstek("En fazla 100 madde eklenebilir.");
  const maddeler = v
    .map((m) => ({ Metin: String(m?.Metin ?? "").trim(), Tamam: m?.Tamam === true }))
    .filter((m) => m.Metin);
  if (maddeler.some((m) => m.Metin.length > 500)) {
    throw new GecersizIstek("Bir madde en fazla 500 karakter olabilir.");
  }
  return maddeler.length ? sqlNStr(JSON.stringify(maddeler)) : "NULL";
}

/**
 * Belge listesi → SP'nin beklediği JSON. Boşsa NULL.
 * Her öğe: { DosyaAdi, MimeTipi, Base64 } (Base64 "data:" öneki olmadan).
 */
function dosyalarJson(v, zorunlu = false) {
  if (bos(v) || (Array.isArray(v) && !v.length)) {
    if (zorunlu) throw new GecersizIstek("Eklenecek dosya yok.");
    return "NULL";
  }
  if (!Array.isArray(v)) throw new GecersizIstek("Dosya listesi dizi olmalı.");
  if (v.length > MAX_DOSYA_SAYISI) {
    throw new GecersizIstek(`Tek seferde en fazla ${MAX_DOSYA_SAYISI} dosya eklenebilir.`);
  }
  const dosyalar = v.map((d) => {
    const ad = String(d?.DosyaAdi ?? "").trim();
    const base64 = String(d?.Base64 ?? "");
    if (!ad) throw new GecersizIstek("Dosya adı boş olamaz.");
    if (ad.length > 255) throw new GecersizIstek("Dosya adı en fazla 255 karakter olabilir.");
    if (!base64 || !BASE64.test(base64)) {
      throw new GecersizIstek(`${ad} okunamadı.`);
    }
    const boyut = Math.floor((base64.length * 3) / 4) - (base64.match(/=+$/)?.[0].length ?? 0);
    if (boyut > MAX_DOSYA_BOYUTU) throw new GecersizIstek(`${ad} 10 MB sınırını aşıyor.`);
    return {
      DosyaAdi: ad,
      MimeTipi: String(d?.MimeTipi ?? "").slice(0, 100) || "application/octet-stream",
      Base64: base64,
    };
  });
  return sqlNStr(JSON.stringify(dosyalar));
}

const jsonOku = (v, varsayilan) => {
  if (bos(v)) return varsayilan;
  try {
    return JSON.parse(v);
  } catch {
    return varsayilan;
  }
};

/** vCrmGorev satırındaki JSON kolonları diziye çevirir. */
const gorevSatiri = (row) => ({
  ...row,
  Sorumlular: jsonOku(row.Sorumlular, []),
  SorumluListesi: jsonOku(row.SorumluListesi, []),
  Maddeler: jsonOku(row.Maddeler, []),
});

function projeDogrula(p) {
  const ad = String(p.Ad ?? "").trim();
  if (!ad) throw new GecersizIstek("Proje adı zorunlu.");
  metinUzunluk(ad, "Proje adı", 100);
  metinUzunluk(p.Aciklama, "Açıklama", 1000);
  if (!bos(p.Renk) && !RENK.test(p.Renk)) throw new GecersizIstek("Geçersiz renk.");
}

const projeAlanlari = (p) => ({
  Ad: sqlNStr(String(p.Ad).trim()),
  Aciklama: sqlNStr(p.Aciklama),
  Renk: sqlStr(p.Renk),
});

// INSERT / UPDATE ortak kontrolleri.
function gorevDogrula(p) {
  const baslik = String(p.Baslik ?? "").trim();
  if (!baslik) throw new GecersizIstek("Görev başlığı zorunlu.");
  metinUzunluk(baslik, "Başlık", 250);
  listedenMi(p.Oncelik, ONCELIKLER, "Geçersiz öncelik.");
  sqlDate(p.SonTarih);
  if (p.AjandayaEkle === true && bos(p.SonTarih)) {
    throw new GecersizIstek("Ajandaya eklemek için son tarih girilmeli.");
  }
  sayi(p.HatirlatmaDakika, "Hatırlatma", { min: 0, max: 60 * 24 * 30, zorunlu: false });
  listedenMi(p.HatirlatmaKanal, HATIRLATMA_KANALLARI, "Geçersiz hatırlatma kanalı.");
}

// CrmGorev_INSERT / CrmGorev_UPDATE_ByID ortak alanları.
// Saatsiz görevde SonTarih'in günü alınır (SP de 00:00'a çeker).
const gorevAlanlari = (p) => ({
  IDCrmProje: sqlInt(p.IDCrmProje),
  Baslik: sqlNStr(String(p.Baslik).trim()),
  Aciklama: sqlNStr(p.Aciklama),
  Oncelik: sqlInt(p.Oncelik ?? 2),
  SonTarih: sqlDate(p.SonTarih),
  SaatVar: sqlBit(p.SaatVar),
  Sorumlular: sorumlularJson(p.Sorumlular),
  AjandayaEkle: sqlBit(p.AjandayaEkle),
  HatirlatmaDakika: sqlInt(p.HatirlatmaDakika),
  HatirlatmaKanal: sqlInt(p.HatirlatmaKanal),
});

/* ------------------------------------------------------------------ */
/* Sorgu tipleri: query → SQL, map → recordset'lerden cevap            */
/* IDKullanici ve IDSirket her zaman session'dan gelir.                */
/* kisitMesaji: { [SQL hata no]: mesaj } — kısıt hatasında özel mesaj. */
/* ------------------------------------------------------------------ */

const queryTypes = {
  /* ---------------- Proje ---------------- */

  // Durum boş → aktif + arşiv. Sayaçlar (açık / gecikmiş / tamamlanan) dahil.
  SELECT_PROJE_LIST: {
    zorunlu: [],
    dogrula: (p) => listedenMi(p.Durum, PROJE_DURUMLARI, "Geçersiz proje durumu."),
    query: (p) =>
      exec("CrmProje_SELECT", {
        IDSirket: sqlInt(p.IDSirket),
        Durum: sqlInt(p.Durum),
      }),
    map: (rs) => rs[0] ?? [],
  },

  INSERT_PROJE: {
    zorunlu: ["Ad"],
    dogrula: projeDogrula,
    query: (p) =>
      exec("CrmProje_INSERT", {
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        ...projeAlanlari(p),
      }),
    map: (rs) => ({ IDCrmProje: ilk(rs)?.IDCrmProje ?? null }),
    // UQ_CrmProje_Ad: aynı ad eşzamanlı iki kez eklenirse.
    kisitMesaji: { 2601: "Bu adda bir proje zaten var." },
  },

  UPDATE_PROJE: {
    zorunlu: ["IDCrmProje", "Ad"],
    dogrula: projeDogrula,
    query: (p) =>
      exec("CrmProje_UPDATE_ByID", {
        IDCrmProje: sqlInt(p.IDCrmProje),
        IDSirket: sqlInt(p.IDSirket),
        ...projeAlanlari(p),
      }),
    map: () => ({ success: true }),
    kisitMesaji: { 2601: "Bu adda bir proje zaten var." },
  },

  // 1 → arşivle, 0 → arşivden çıkar.
  UPDATE_PROJE_DURUM: {
    zorunlu: ["IDCrmProje", "Durum"],
    dogrula: (p) => listedenMi(p.Durum, PROJE_DURUMLARI, "Geçersiz proje durumu."),
    query: (p) =>
      exec("CrmProje_UPDATE_Durum", {
        IDCrmProje: sqlInt(p.IDCrmProje),
        IDSirket: sqlInt(p.IDSirket),
        Durum: sqlInt(p.Durum),
      }),
    map: () => ({ success: true }),
  },

  // Sadece görevi olmayan proje (SP 50003 → "Projeyi arşivleyin").
  DELETE_PROJE: {
    zorunlu: ["IDCrmProje"],
    query: (p) =>
      exec("CrmProje_DELETE_ByID", {
        IDCrmProje: sqlInt(p.IDCrmProje),
        IDSirket: sqlInt(p.IDSirket),
      }),
    map: () => ({ success: true }),
    kisitMesaji: { 547: "Görevi olan proje silinemez. Projeyi arşivleyin." },
  },

  /* ---------------- Görev: okuma ---------------- */

  // IDCrmProje boş → tüm projeler. Kapsam: 1 bana atanan, 2 oluşturduğum, boş tümü.
  SELECT_LIST: {
    zorunlu: [],
    dogrula: (p) => listedenMi(p.Kapsam, KAPSAMLAR, "Geçersiz kapsam."),
    query: (p) =>
      exec("CrmGorev_SELECT", {
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        IDCrmProje: sqlInt(p.IDCrmProje ?? 0),
        Kapsam: sqlInt(p.Kapsam),
        SadeceAcik: sqlBit(p.SadeceAcik),
      }),
    map: (rs) => (rs[0] ?? []).map(gorevSatiri),
  },

  // { ...gorev, Yorumlar: [...], Dosyalar: [...] } — dosyalar içeriksiz (meta).
  SELECT_BY_ID: {
    zorunlu: ["IDCrmGorev"],
    query: (p) =>
      exec("CrmGorev_SELECT_ByID", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
      }),
    map: (rs) => {
      const gorev = ilk(rs);
      return gorev
        ? { ...gorevSatiri(gorev), Yorumlar: rs[1] ?? [], Dosyalar: rs[2] ?? [] }
        : null;
    },
  },

  /* ---------------- Görev: kayıt ---------------- */

  // Maddeler ve belgeler opsiyonel. AjandayaEkle → takvim kaydı da açılır.
  INSERT: {
    zorunlu: ["IDCrmProje", "Baslik", "Sorumlular"],
    dogrula: gorevDogrula,
    query: (p) =>
      exec("CrmGorev_INSERT", {
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        ...gorevAlanlari(p),
        Maddeler: maddelerJson(p.Maddeler),
        Dosyalar: dosyalarJson(p.Dosyalar),
      }),
    map: (rs) => ({
      IDCrmGorev: ilk(rs)?.IDCrmGorev ?? null,
      IDAjanda: ilk(rs)?.IDAjanda ?? null,
    }),
  },

  // Formdaki tüm alanlar gönderilmeli. Durum ve maddeler ayrı tiplerle değişir.
  UPDATE: {
    zorunlu: ["IDCrmGorev", "IDCrmProje", "Baslik", "Sorumlular"],
    dogrula: gorevDogrula,
    query: (p) =>
      exec("CrmGorev_UPDATE_ByID", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        ...gorevAlanlari(p),
      }),
    map: () => ({ success: true }),
  },

  // Pano / drawer. Geçişler serbest; SP sistem yorumu yazar.
  UPDATE_DURUM: {
    zorunlu: ["IDCrmGorev", "Durum"],
    dogrula: (p) => listedenMi(p.Durum, GOREV_DURUMLARI, "Geçersiz görev durumu."),
    query: (p) =>
      exec("CrmGorev_UPDATE_Durum", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        Durum: sqlInt(p.Durum),
      }),
    map: () => ({ success: true }),
  },

  // Checklist'in tamamı gönderilir (boş dizi → liste silinir).
  UPDATE_MADDELER: {
    zorunlu: ["IDCrmGorev"],
    query: (p) =>
      exec("CrmGorev_UPDATE_Maddeler", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        Maddeler: maddelerJson(p.Maddeler ?? []),
      }),
    map: () => ({ success: true }),
  },

  // Sadece oluşturan. Takvim kaydı soft-delete edilir.
  DELETE: {
    zorunlu: ["IDCrmGorev"],
    query: (p) =>
      exec("CrmGorev_DELETE_ByID", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
      }),
    map: () => ({ success: true }),
  },

  /* ---------------- Yorum ---------------- */

  // Metin ve belgeden en az biri dolu olmalı (SP de kontrol eder).
  INSERT_YORUM: {
    zorunlu: ["IDCrmGorev"],
    dogrula: (p) => {
      metinUzunluk(p.Metin, "Yorum", 2000);
      if (String(p.Metin ?? "").trim() === "" && !(Array.isArray(p.Dosyalar) && p.Dosyalar.length)) {
        throw new GecersizIstek("Yorum ya da belge girilmeli.");
      }
    },
    query: (p) =>
      exec("CrmGorevYorum_INSERT", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        Metin: sqlNStr(p.Metin),
        Dosyalar: dosyalarJson(p.Dosyalar),
      }),
    map: (rs) => ({ IDCrmGorevYorum: ilk(rs)?.IDCrmGorevYorum ?? null }),
  },

  // Sadece yazan; sistem satırı düzenlenmez.
  UPDATE_YORUM: {
    zorunlu: ["IDCrmGorevYorum"],
    dogrula: (p) => metinUzunluk(p.Metin, "Yorum", 2000),
    query: (p) =>
      exec("CrmGorevYorum_UPDATE_ByID", {
        IDCrmGorevYorum: sqlInt(p.IDCrmGorevYorum),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        Metin: sqlNStr(p.Metin),
      }),
    map: () => ({ success: true }),
  },

  // Yorumu ve eklerini siler. Sadece yazan.
  DELETE_YORUM: {
    zorunlu: ["IDCrmGorevYorum"],
    query: (p) =>
      exec("CrmGorevYorum_DELETE_ByID", {
        IDCrmGorevYorum: sqlInt(p.IDCrmGorevYorum),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
      }),
    map: () => ({ success: true }),
  },

  /* ---------------- Belge ---------------- */

  // Görevin kendi ekleri (drawer → Belgeler). Yorum ekleri INSERT_YORUM ile gelir.
  INSERT_DOSYA: {
    zorunlu: ["IDCrmGorev"],
    query: (p) =>
      exec("CrmGorevDosya_INSERT", {
        IDCrmGorev: sqlInt(p.IDCrmGorev),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
        Dosyalar: dosyalarJson(p.Dosyalar, true),
      }),
    map: () => ({ success: true }),
  },

  // Tek dosyanın içeriği: { IDCrmGorevDosya, DosyaAdi, MimeTipi, Boyut, Base64 }.
  SELECT_DOSYA: {
    zorunlu: ["IDCrmGorevDosya"],
    query: (p) =>
      exec("CrmGorevDosya_SELECT_ByID", {
        IDCrmGorevDosya: sqlInt(p.IDCrmGorevDosya),
        IDSirket: sqlInt(p.IDSirket),
      }),
    map: (rs) => {
      const dosya = ilk(rs);
      if (!dosya) return null;
      const { Icerik, ...meta } = dosya;
      return { ...meta, Base64: Icerik ? Buffer.from(Icerik).toString("base64") : "" };
    },
  },

  // Yükleyen ya da görevi oluşturan.
  DELETE_DOSYA: {
    zorunlu: ["IDCrmGorevDosya"],
    query: (p) =>
      exec("CrmGorevDosya_DELETE_ByID", {
        IDCrmGorevDosya: sqlInt(p.IDCrmGorevDosya),
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
      }),
    map: () => ({ success: true }),
  },
};

// SQL Server kısıt ihlalleri (CHECK / FK: 547, UNIQUE: 2627 / 2601) → 400.
const KISIT_HATA = [547, 2601, 2627];

export const POST = withSession(async (request, session) => {
  let tanim;
  try {
    const payload = await request.json();
    const { type } = payload;
    tanim = queryTypes[type];

    if (!tanim) {
      return fail(session.isMobile, "Geçersiz sorgu tipi", 400);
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

    const recordsets = await ExecuteQueryRecordsets(tanim.query(params));
    return ok(session.isMobile, tanim.map(recordsets));
  } catch (err) {
    if (err instanceof GecersizIstek) {
      return fail(session.isMobile, err.message, 400, "VALIDATION_ERROR");
    }

    const spHata = SP_HATA[err?.number];
    if (spHata) {
      return fail(session.isMobile, err.message, spHata[0], spHata[1]);
    }

    if (KISIT_HATA.includes(err?.number)) {
      console.error("API Kısıt Hatası (gorev):", err.message);
      return fail(
        session.isMobile,
        tanim?.kisitMesaji?.[err.number] ??
          "Gönderilen değerler geçersiz. Lütfen alanları kontrol edin.",
        400,
        "VALIDATION_ERROR",
      );
    }

    console.error("API Error (gorev):", err);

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
