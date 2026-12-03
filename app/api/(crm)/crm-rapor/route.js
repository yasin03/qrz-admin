// CRM raporları API'si (/crm/raporlar). Dönem bazlı özet, kırılım ve detay.
// SP'ler: /sql/crm_rapor.sql — dönem raporları @Baslangic / @Bitis (gün, dahil) alır;
// paket bitiş raporu dönem almaz (bugünün durumu).
import { NextResponse } from "next/server";
import { differenceInCalendarDays } from "date-fns";
import { ExecuteQueryRecordsets } from "@/lib/db";
import { ok, fail, withSession } from "@/lib/api-session";
import { KULLANICI_TIPI } from "@/lib/roles";
import { GecersizIstek, SP_HATA, bos, exec, gunAl, ilk, sayi, sqlBit, sqlGun, sqlInt } from "@/lib/sql";

// Aylık seri SP'de tek tek ay üretiyor; çok uzun aralık hem grafiği hem sorguyu bozar.
const EN_FAZLA_GUN = 3 * 366;

function donemDogrula(p) {
  const bas = gunAl(p.Baslangic);
  const bit = gunAl(p.Bitis);
  if (!bas || !bit) throw new GecersizIstek("Başlangıç ve bitiş tarihi zorunlu.");
  if (bit < bas) throw new GecersizIstek("Bitiş tarihi başlangıç tarihinden önce olamaz.");
  if (differenceInCalendarDays(new Date(bit), new Date(bas)) > EN_FAZLA_GUN) {
    throw new GecersizIstek("Rapor aralığı en fazla 3 yıl olabilir.");
  }
}

// Rol gereken istek (ör. tüm şirketlerin verisi) → 403.
class YetkiYok extends Error {}

const donemParams = (p) => ({
  IDSirket: sqlInt(p.IDSirket),
  Baslangic: sqlGun(p.Baslangic),
  Bitis: sqlGun(p.Bitis),
});

const queryTypes = {
  // { Ozet, Aylik, Satiscilar, Musteriler, IptalNedenleri, Satislar }
  SELECT_SATIS: {
    zorunlu: ["Baslangic", "Bitis"],
    dogrula: donemDogrula,
    query: (p) => exec("CrmRapor_SELECT_Satis", donemParams(p)),
    map: (rs) => ({
      Ozet: ilk(rs, 0),
      Aylik: rs[1] ?? [],
      Satiscilar: rs[2] ?? [],
      Musteriler: rs[3] ?? [],
      IptalNedenleri: rs[4] ?? [],
      Satislar: rs[5] ?? [],
    }),
  },

  // { Ozet, Aylik, Hazirlayanlar, RedNedenleri, Teklifler }
  SELECT_TEKLIF: {
    zorunlu: ["Baslangic", "Bitis"],
    dogrula: donemDogrula,
    query: (p) => exec("CrmRapor_SELECT_Teklif", donemParams(p)),
    map: (rs) => ({
      Ozet: ilk(rs, 0),
      Aylik: rs[1] ?? [],
      Hazirlayanlar: rs[2] ?? [],
      RedNedenleri: rs[3] ?? [],
      Teklifler: rs[4] ?? [],
    }),
  },

  // Tahsilat (dönem) + alacak ve yaşlandırma (bugün).
  // { Ozet, Aylik, OdemeSekilleri, Yaslandirma, Alacaklar, Tahsilatlar }
  SELECT_TAHSILAT: {
    zorunlu: ["Baslangic", "Bitis"],
    dogrula: donemDogrula,
    query: (p) => exec("CrmRapor_SELECT_Tahsilat", donemParams(p)),
    map: (rs) => ({
      Ozet: ilk(rs, 0),
      Aylik: rs[1] ?? [],
      OdemeSekilleri: rs[2] ?? [],
      Yaslandirma: rs[3] ?? [],
      Alacaklar: rs[4] ?? [],
      Tahsilatlar: rs[5] ?? [],
    }),
  },

  // Yenilenmemiş abonelikler, bitişe en yakın önce. GecmisGun boş → süresi
  // dolmuşların hepsi; sayı → en fazla o kadar gün önce dolmuş olanlar.
  // TumSirketler = true → CRM verisi olan tüm şirketler (bayilerin müşterileri); sadece ADMIN.
  SELECT_PAKET_BITIS: {
    zorunlu: [],
    dogrula: (p) => {
      sayi(p.GecmisGun, "Gün", { min: 0, max: 3650, zorunlu: false });
      if (sqlBit(p.TumSirketler) === "1" && p.KullaniciTipi !== KULLANICI_TIPI.ADMIN) {
        throw new YetkiYok("Tüm şirketlerin paketlerini sadece admin görebilir.");
      }
    },
    query: (p) =>
      exec("CrmRapor_SELECT_PaketBitis", {
        IDSirket: sqlInt(p.IDSirket),
        GecmisGun: sqlInt(p.GecmisGun),
        TumSirketler: sqlBit(p.TumSirketler),
      }),
    map: (rs) => rs[0] ?? [],
  },
};

export const POST = withSession(async (request, session) => {
  try {
    const payload = await request.json();
    const { type } = payload;
    const tanim = queryTypes[type];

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
    // Rol de oturumdan; yetki kontrolleri (dogrula) bunu kullanır.
    const params = {
      ...(payload.params ?? {}),
      IDKullanici: session.user.IDKullanici,
      IDSirket: session.user.IDSirket,
      KullaniciTipi: session.user.IDKullaniciTip,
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

    if (err instanceof YetkiYok) {
      return fail(session.isMobile, err.message, 403, "FORBIDDEN");
    }

    const spHata = SP_HATA[err?.number];
    if (spHata) {
      return fail(session.isMobile, err.message, spHata[0], spHata[1]);
    }

    console.error("API Error (crm-rapor):", err);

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
