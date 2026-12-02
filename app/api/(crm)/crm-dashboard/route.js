// CRM dashboard (/crm) API'si: tek çağrıda KPI, aylık seri ve aksiyon listeleri.
// SP: /sql/crm_dashboard.sql (CrmDashboard_SELECT_Ozet, 9 result set).
// Görevler oturumdaki kullanıcıya atanmış olanlardır; geri kalan her şey şirketin tamamı.
import { NextResponse } from "next/server";
import { ExecuteQueryRecordsets } from "@/lib/db";
import { ok, fail, withSession } from "@/lib/api-session";
import { GecersizIstek, SP_HATA, bos, exec, ilk, sqlInt } from "@/lib/sql";

const queryTypes = {
  // { Kpi, Aylik, Randevular, Gorevler, Teklifler, Yenilemeler, Borclular, Gorusulmeyenler, TeklifDurumlari }
  SELECT_OZET: {
    zorunlu: [],
    query: (p) =>
      exec("CrmDashboard_SELECT_Ozet", {
        IDSirket: sqlInt(p.IDSirket),
        IDKullanici: sqlInt(p.IDKullanici),
      }),
    map: (rs) => ({
      Kpi: ilk(rs, 0),
      Aylik: rs[1] ?? [],
      Randevular: rs[2] ?? [],
      Gorevler: rs[3] ?? [],
      Teklifler: rs[4] ?? [],
      Yenilemeler: rs[5] ?? [],
      Borclular: rs[6] ?? [],
      Gorusulmeyenler: rs[7] ?? [],
      TeklifDurumlari: rs[8] ?? [],
    }),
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

    console.error("API Error (crm-dashboard):", err);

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
