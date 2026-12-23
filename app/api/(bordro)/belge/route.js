// Özlük belgeleri: templates/ozluk-belgeler/<BelgeKodu>.docx şablonunu personel
// ve şirket bilgisiyle doldurup .docx (tek personel) ya da .zip (çoklu) döner.
// Alan eşlemesi: modules/bordro/lib/belge-alanlar.ts · Belge listesi: modules/bordro/lib/belgeler.ts
import path from "node:path";

import { NextResponse } from "next/server";
import PizZip from "pizzip";
import { ExecuteQueryRecordsets } from "@/lib/db";
import { fail, withSession } from "@/lib/api-session";
import { KULLANICI_TIPI } from "@/lib/roles";
import { GecersizIstek, SP_HATA, bos, ilk, sqlInt, sqlStr } from "@/lib/sql";
import { personelAlanlari, puantajAlanlari, metin } from "@/modules/bordro/lib/belge-alanlar";
import { OZLUK_BELGE_KLASORU, docxDoldur } from "@/modules/bordro/lib/belge-doldur";
import { BELGE_DATA } from "@/modules/bordro/lib/belgeler";

/* ------------------------------------------------------------------ */
/* Yetki ve veri okuma                                                 */
/* ------------------------------------------------------------------ */

// Personel listesi (ve özlük belgeleri) yönetici ekranı; personel rolü kapalı.
const IZINLI_ROLLER = [KULLANICI_TIPI.ADMIN, KULLANICI_TIPI.YONETICI];

class YetkiYok extends Error {}

const kayitOku = async (sorgu) => ilk(await ExecuteQueryRecordsets(sorgu));

/**
 * Personel + şubesi. Personel detay SP'si şirket kontrolü yapmadığı için şube
 * üzerinden personelin oturumdaki şirkete ait olduğu doğrulanır; aksi halde
 * başka şirketin personeli için belge üretilebilirdi.
 */
async function kurumluPersonelOku(IDSubePersonel, IDSirket) {
  const personel = await kayitOku(
    `EXEC [dbo].[SubePersonel_SELECTByIDSubePersonel] ${sqlInt(IDSubePersonel)}`,
  );
  if (!personel) throw new YetkiYok("Personel bulunamadı.");

  const sube = await kayitOku(`EXEC [dbo].[Sube_SelectByIDSube] ${sqlInt(personel.IDSube)}`);
  if (!sube || String(sube.IDSirket) !== String(IDSirket)) {
    throw new YetkiYok("Bu personel için belge oluşturma yetkiniz yok.");
  }

  return { personel, sube };
}

const sirketOku = (IDSirket) =>
  kayitOku(`EXEC [dbo].[Sirket_SELECTByIDSirket] ${sqlInt(IDSirket)}`);

/* ------------------------------------------------------------------ */
/* Belge oluşturma                                                     */
/* ------------------------------------------------------------------ */

// Toplu indirmede tek istekte en fazla bu kadar personel (sunucu yükü)
const TOPLU_UST_SINIR = 200;

const belgeBul = (kod) => BELGE_DATA.find((b) => b.key === kod);

/** Belge kodu + dönem (dönemli belgelerde Yil/Ay) kontrolü */
function belgeDogrula(p) {
  const belge = belgeBul(p.BelgeKodu);
  if (!belge) throw new GecersizIstek("Geçersiz belge.");
  if (belge.donemli) {
    const yil = Number(p.Yil);
    const ay = Number(p.Ay);
    if (!Number.isInteger(yil) || yil < 2000 || yil > 2100)
      throw new GecersizIstek("Geçerli bir yıl seçin.");
    if (!Number.isInteger(ay) || ay < 1 || ay > 12)
      throw new GecersizIstek("Geçerli bir ay seçin.");
  }
}

/** Tek personel için doldurulmuş .docx: { dosya, adSoyad } */
async function belgeOlustur(belge, IDSubePersonel, p, sirket) {
  const { personel, sube } = await kurumluPersonelOku(IDSubePersonel, p.IDSirket);
  const adSoyad = `${metin(personel.Ad)} ${metin(personel.Soyad)}`.trim();

  let alanlar;
  if (belge.donemli) {
    const ay = String(Number(p.Ay)).padStart(2, "0");
    const puantaj = await kayitOku(
      `EXEC [dbo].[UcretCizelgesi_SELECTByIDSubePersonel] ${sqlInt(IDSubePersonel)}, ${sqlStr(String(Number(p.Yil)))}, ${sqlStr(ay)}`,
    );
    alanlar = puantajAlanlari(
      // Puantaj kaydı yoksa ad soyad yine personelden gelsin
      puantaj ?? { AdSoyad: adSoyad },
      { sirket, sube },
      { yil: p.Yil, ay: p.Ay },
    );
  } else {
    alanlar = personelAlanlari(personel, { sirket, sube });
  }

  // BelgeKodu beyaz listeden geldiği için dosya yolu güvenli
  const dosya = await docxDoldur(
    path.join(OZLUK_BELGE_KLASORU, `${belge.key}.docx`),
    alanlar,
  );
  return { dosya, adSoyad };
}

// Dosya adında Windows'ta geçersiz karakterler
const dosyaAdiTemizle = (ad) => ad.replace(/[\\/:*?"<>|]/g, "").trim();

const DOCX_TIPI =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/* ------------------------------------------------------------------ */
/* Sorgu tipleri                                                       */
/* ------------------------------------------------------------------ */

// calistir → { dosya: Buffer, dosyaAdi, icerikTipi }; handler dosya olarak döner.
const queryTypes = {
  // Tek personelin doldurulmuş belgesi (.docx). Dönemli belgelerde
  // (Aylık Puantaj Cetveli) Yil + Ay zorunlu.
  SELECT_BELGE_DOCX: {
    zorunlu: ["BelgeKodu", "IDSubePersonel"],
    dogrula: belgeDogrula,
    calistir: async (p) => {
      const belge = belgeBul(p.BelgeKodu);
      const sirket = await sirketOku(p.IDSirket);
      const { dosya, adSoyad } = await belgeOlustur(belge, p.IDSubePersonel, p, sirket);
      return {
        dosya,
        dosyaAdi: dosyaAdiTemizle(`${belge.label} - ${adSoyad}.docx`),
        icerikTipi: DOCX_TIPI,
      };
    },
  },

  // Birden fazla personelin belgesi tek .zip içinde (her personele bir .docx).
  // Biri bile başka şirkete aitse istek tümden reddedilir.
  SELECT_BELGE_ZIP: {
    zorunlu: ["BelgeKodu", "IDSubePersonelListesi"],
    dogrula: (p) => {
      belgeDogrula(p);
      const liste = p.IDSubePersonelListesi;
      if (!Array.isArray(liste) || liste.length === 0)
        throw new GecersizIstek("En az bir personel seçin.");
      if (liste.length > TOPLU_UST_SINIR)
        throw new GecersizIstek(`Tek seferde en fazla ${TOPLU_UST_SINIR} personel seçilebilir.`);
    },
    calistir: async (p) => {
      const belge = belgeBul(p.BelgeKodu);
      const sirket = await sirketOku(p.IDSirket);
      const zip = new PizZip();
      const kullanilanAdlar = new Set();

      // Sırayla: aynı anda yüzlerce SP çağrısı veritabanını yormasın
      for (const id of [...new Set(p.IDSubePersonelListesi.map(String))]) {
        const { dosya, adSoyad } = await belgeOlustur(belge, id, p, sirket);
        // Aynı ad soyadlı personeller birbirinin dosyasını ezmesin
        let ad = dosyaAdiTemizle(`${belge.label} - ${adSoyad}`);
        for (let i = 2; kullanilanAdlar.has(ad); i++) {
          ad = dosyaAdiTemizle(`${belge.label} - ${adSoyad} (${i})`);
        }
        kullanilanAdlar.add(ad);
        zip.file(`${ad}.docx`, dosya);
      }

      return {
        dosya: zip.generate({ type: "nodebuffer", compression: "DEFLATE" }),
        dosyaAdi: dosyaAdiTemizle(`${belge.label}.zip`),
        icerikTipi: "application/zip",
      };
    },
  },
};

/* ------------------------------------------------------------------ */
/* Handler                                                             */
/* ------------------------------------------------------------------ */

export const POST = withSession(async (request, session) => {
  try {
    const payload = await request.json();
    const { type } = payload;
    const tanim = queryTypes[type];

    if (!tanim) {
      return fail(session.isMobile, "Geçersiz sorgu tipi", 400);
    }

    if (!IZINLI_ROLLER.includes(String(session.user.IDKullaniciTip))) {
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
      return fail(session.isMobile, `Eksik alan: ${eksik.join(", ")}`, 400, "VALIDATION_ERROR");
    }

    tanim.dogrula?.(params);

    const { dosya, dosyaAdi, icerikTipi } = await tanim.calistir(params, session);
    return new Response(dosya, {
      headers: {
        "Content-Type": icerikTipi,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(dosyaAdi)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof GecersizIstek) {
      return fail(session.isMobile, err.message, 400, "VALIDATION_ERROR");
    }

    if (err instanceof YetkiYok) {
      return fail(session.isMobile, err.message, 403, "FORBIDDEN");
    }

    const spHata = SP_HATA[err?.number];
    if (spHata) {
      return fail(session.isMobile, err.message, spHata[0], spHata[1]);
    }

    // Şablonda bozuk yer tutucu (docxtemplater): hangi alan olduğu loglanır
    if (err?.properties?.errors) {
      console.error(
        "API Error (belge) şablon hatası:",
        err.properties.errors.map((e) => e.properties?.explanation),
      );
      return fail(session.isMobile, "Belge şablonu hatalı. Lütfen yöneticiye bildirin.", 500);
    }

    console.error("API Error (belge):", err);
    return NextResponse.json(
      { message: "Bir hata oluştu. Lütfen tekrar deneyiniz" },
      { status: 500 },
    );
  }
});
