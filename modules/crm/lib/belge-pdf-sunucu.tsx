// Teklif / ekstre PDF'inin sunucuda üretilmesi (e-posta eki). Belgeler
// önizlemeyle aynıdır (belge-pdf.tsx); sadece font ve logo tarayıcı adresi
// yerine diskten (public/) okunur. Sadece sunucuda (API route) çağrılır.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { renderToBuffer } from "@react-pdf/renderer";

import { registerPdfFont } from "@/components/export/exporters/pdf-font";
import { BELGE_LOGO_YOLU, BelgePdfDocument, EkstrePdfDocument } from "@/modules/crm/lib/belge-pdf";
import type { EkstrePdfVeri } from "@/modules/crm/types/finans";
import type { BelgePdfVeri } from "@/modules/crm/types/teklif";

// Next standalone çıktısında da public/ klasörü çalışma dizininin altındadır.
const publicYolu = (...parcalar: string[]) => path.join(process.cwd(), "public", ...parcalar);

let logoCache: string | undefined;

/** Logo data URI'si; okunamazsa undefined (PDF'te logo yerine marka adı yazılır). */
async function logoDataUri() {
  if (logoCache) return logoCache;
  try {
    const dosya = await readFile(publicYolu(...BELGE_LOGO_YOLU.split("/").filter(Boolean)));
    logoCache = `data:image/png;base64,${dosya.toString("base64")}`;
    return logoCache;
  } catch {
    return undefined;
  }
}

function fontKaydet() {
  registerPdfFont((dosya) => publicYolu("fonts", dosya));
}

/** Teklif / satış PDF'i (Buffer). */
export async function belgePdfBuffer(v: BelgePdfVeri): Promise<Buffer> {
  fontKaydet();
  return renderToBuffer(<BelgePdfDocument v={v} logo={await logoDataUri()} />);
}

/** Hesap ekstresi PDF'i (Buffer). */
export async function ekstrePdfBuffer(v: EkstrePdfVeri): Promise<Buffer> {
  fontKaydet();
  return renderToBuffer(<EkstrePdfDocument v={v} logo={await logoDataUri()} />);
}
