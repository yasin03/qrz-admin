// Boş içe aktarma şablonlarını (templates/sablonlar) oturumlu kullanıcıya verir.
// Dosya indirme olduğu için tek POST kalıbı yerine GET: <a href download> ile
// doğrudan kullanılabilsin. Şablonlar public/ dışında, oturumsuz erişilemez.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { fail, withSession } from "@/lib/api-session";

const SABLON_KLASORU = path.join(process.cwd(), "templates", "sablonlar");

// Sadece bu listedeki dosyalar verilir (path traversal'a karşı beyaz liste)
const SABLONLAR = {
  "Personel_Sablon.xlsx":
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export const GET = withSession(async (request, session) => {
  const ad = request.nextUrl.searchParams.get("ad") ?? "";
  const contentType = SABLONLAR[ad];

  if (!contentType) {
    return fail(session.isMobile, "Şablon bulunamadı.", 404);
  }

  try {
    const dosya = await readFile(path.join(SABLON_KLASORU, ad));
    return new Response(dosya, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(ad)}`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    console.error("API Error (sablon):", err);
    return fail(session.isMobile, "Şablon okunamadı.", 500);
  }
});
