// Teklif / satış belgesi ve hesap ekstresi PDF'inin tarayıcıda üretilmesi
// (önizleme, indir, yazdır). Belgelerin kendisi belge-pdf.tsx'te; sunucu
// tarafı (e-posta eki) belge-pdf-sunucu.tsx'te. Bu modül ağır olduğu için
// ekranlarda dinamik import edilir (bkz. components/teklifler/TeklifPdfOnizleme.tsx).
import { pdf } from "@react-pdf/renderer";

import { registerPdfFont } from "@/components/export/exporters/pdf-font";
import { getLogoDataUri } from "@/lib/company";
import { BELGE_LOGO_YOLU, BelgePdfDocument, EkstrePdfDocument } from "@/modules/crm/lib/belge-pdf";
import type { EkstrePdfVeri } from "@/modules/crm/types/finans";
import type { BelgePdfVeri } from "@/modules/crm/types/teklif";

/** Hesap ekstresi PDF'ini üretir. */
export async function ekstrePdfBlob(v: EkstrePdfVeri): Promise<Blob> {
  registerPdfFont();
  const logo = await getLogoDataUri(BELGE_LOGO_YOLU).catch(() => undefined);
  return pdf(<EkstrePdfDocument v={v} logo={logo} />).toBlob();
}

/** Teklif / satış PDF'ini üretir (QR Zaman logosu dahil). */
export async function belgePdfBlob(v: BelgePdfVeri): Promise<Blob> {
  registerPdfFont();
  // Logo yüklenemezse PDF'i engelleme, logo yerine marka adı yazılır.
  const logo = await getLogoDataUri(BELGE_LOGO_YOLU).catch(() => undefined);
  return pdf(<BelgePdfDocument v={v} logo={logo} />).toBlob();
}
