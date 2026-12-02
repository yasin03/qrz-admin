import { format } from "date-fns";
import { toast } from "sonner";

import { fileToBase64, formatFileSize } from "@/modules/core/components/destek/destek-utils";
import type { CrmGorevYeniDosya } from "@/modules/crm/types/gorev";

export { formatFileSize };

/** Destek ile aynı sınırlar; API ve SP de kontrol eder. */
export const MAX_GOREV_DOSYA_SAYISI = 5;
export const MAX_GOREV_DOSYA_BOYUTU = 10 * 1024 * 1024;

export const resimMi = (mimeTipi: string | null | undefined) => !!mimeTipi?.startsWith("image/");

const UZANTI: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

/**
 * Panodan yapıştırılan ekran görüntüsünün adı yoktur ya da tarayıcı "image.png"
 * verir; WhatsApp'taki gibi zamanlı bir ad verilir.
 */
function dosyaAdi(file: File, i: number) {
  if (file.name && file.name !== "image.png") return file.name;
  const ek = i > 0 ? `-${i + 1}` : "";
  return `ekran-goruntusu-${format(new Date(), "yyyy-MM-dd-HH-mm-ss")}${ek}.${UZANTI[file.type] ?? "png"}`;
}

/**
 * Seçilen / yapıştırılan / bırakılan dosyaları sınırlara göre süzüp okur.
 * Sınır aşımları toast ile bildirilir; okunabilenler döner.
 */
export async function dosyalariOku(files: File[], mevcutSayi: number): Promise<CrmGorevYeniDosya[]> {
  if (!files.length) return [];

  const kalanHak = MAX_GOREV_DOSYA_SAYISI - mevcutSayi;
  if (kalanHak <= 0) {
    toast.error(`En fazla ${MAX_GOREV_DOSYA_SAYISI} dosya ekleyebilirsiniz.`);
    return [];
  }

  const buyukler = files.filter((f) => f.size > MAX_GOREV_DOSYA_BOYUTU);
  if (buyukler.length) {
    toast.error(
      `${buyukler.map((f) => f.name || "Ekran görüntüsü").join(", ")} ${formatFileSize(MAX_GOREV_DOSYA_BOYUTU)} sınırını aşıyor.`,
    );
  }

  const uygun = files.filter((f) => f.size > 0 && f.size <= MAX_GOREV_DOSYA_BOYUTU);
  if (uygun.length > kalanHak) {
    toast.warning(`En fazla ${MAX_GOREV_DOSYA_SAYISI} dosya eklenebilir, ilk ${kalanHak} dosya alındı.`);
  }

  try {
    return await Promise.all(
      uygun.slice(0, kalanHak).map(async (file, i) => ({
        DosyaAdi: dosyaAdi(file, i),
        MimeTipi: file.type || "application/octet-stream",
        Boyut: file.size,
        Base64: await fileToBase64(file),
      })),
    );
  } catch {
    toast.error("Dosya okunamadı, lütfen tekrar deneyin.");
    return [];
  }
}

/** base64 içerikli dosyayı tarayıcıda indirir. */
export function base64Indir(dosya: { DosyaAdi: string; MimeTipi: string; Base64: string }) {
  const url = base64Url(dosya);
  const link = document.createElement("a");
  link.href = url;
  link.download = dosya.DosyaAdi;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** base64 → object URL (resim önizlemesi / indirme). Kullanan revoke etmeli. */
export function base64Url(dosya: { MimeTipi: string; Base64: string }) {
  const bytes = Uint8Array.from(atob(dosya.Base64), (c) => c.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type: dosya.MimeTipi }));
}
