// Word şablonunu ({Alan} yer tutucuları) verilen alanlarla doldurur.
// Diskten okuduğu için yalnızca sunucuda (API route) kullanılır; bir bileşen
// import ederse server-only build'i açık hatayla durdurur.
import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";

import Docxtemplater from "docxtemplater";
import PizZip from "pizzip";

/** Sunucuda uygulama kökündeki templates/ozluk-belgeler klasörü */
export const OZLUK_BELGE_KLASORU = path.join(
  process.cwd(),
  "templates",
  "ozluk-belgeler",
);

export async function docxDoldur(
  sablonYolu: string,
  alanlar: Record<string, string>,
): Promise<Buffer> {
  const zip = new PizZip(await readFile(sablonYolu));
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    // Şablonda olup veride olmayan alan "undefined" yazmasın, boş kalsın
    nullGetter: () => "",
  });
  doc.render(alanlar);
  return doc.getZip().generate({ type: "nodebuffer", compression: "DEFLATE" });
}
