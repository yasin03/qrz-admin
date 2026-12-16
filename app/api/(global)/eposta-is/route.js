// Zamanlanmış e-posta işleri. Oturumsuz, x-api-key ile korunur (lib/api-key).
// Windows Görev Zamanlayıcı her gün sabah çağırır:
//   POST /api/eposta-is  { "type": "OTOMASYON_TARA" }
// Plan: .claude/eposta-yapilacaklar.md → Faz 2. SP'ler: /sql/eposta_otomasyon.sql
import { NextResponse } from "next/server";
import { ok, fail } from "@/lib/api-session";
import { withApiKey } from "@/lib/api-key";
import { SP_HATA } from "@/lib/sql";
import { yenilemeHatirlatmalariniGonder } from "@/modules/crm/eposta/yenileme";

// Hatırlatmaların tarandığı şirket (QR Zaman'ın kendi CRM'i). Web formlarıyla
// aynı şirket; gerekirse .env ile değiştirilir.
const OTOMASYON_IDSIRKET =
  process.env.EPOSTA_OTOMASYON_IDSIRKET || process.env.WEB_FORM_IDSIRKET || "9";

const isler = {
  // Abonelik yenileme hatırlatmaları (günde bir). Aynı gün tekrar çalışırsa
  // gönderilmiş hatırlatmalar tekrar gitmez.
  OTOMASYON_TARA: async () => ({
    Yenileme: await yenilemeHatirlatmalariniGonder({ IDSirket: OTOMASYON_IDSIRKET, deneme: false }),
  }),
};

export const POST = withApiKey(async (request) => {
  try {
    const { type } = await request.json().catch(() => ({}));
    const is = isler[type];
    if (!is) return fail(false, "Geçersiz iş tipi", 400);

    const sonuc = await is();
    // Görev Zamanlayıcı çıktısında / sunucu logunda görünsün.
    console.info(`[eposta-is] ${type}:`, JSON.stringify({ ...sonuc.Yenileme, Satirlar: undefined }));
    return ok(false, sonuc);
  } catch (err) {
    const spHata = SP_HATA[err?.number];
    if (spHata) return fail(false, err.message, spHata[0], spHata[1]);

    // Oturumsuz route: hata detayı dışarı verilmez, sadece loglanır.
    console.error("API Error (eposta-is):", err);
    return NextResponse.json({ message: "Bir hata oluştu." }, { status: 500 });
  }
});
