/*
 * Puantaj özet (toplam) kolonları. Puantaj gridi ve PDKS raporunun detaylı
 * Excel aktarımı aynı kolonları aynı sırayla gösterir.
 */
import type { PuantajSelectResponseType } from "@/modules/bordro/types/puantaj";

export type ToplamKolonu = {
  id: string;
  label: string;
  /** Değeri bu alanların toplamıdır; tek alan verilirse olduğu gibi gösterilir */
  alanlar: (keyof PuantajSelectResponseType)[];
  /** saat: ondalık saat "s:dd" gösterilir (187.5 → 187:30), gun: olduğu gibi */
  tip: "saat" | "gun";
};

// Gün kolonlarından sonra gelen özet kolonlar; sıra Excel puantaj şablonuyla aynı.
// SP bazı toplamları parça parça döndüğü için Excel'deki karşılıkları burada toplanır.
export const TOPLAM_KOLONLARI: ToplamKolonu[] = [
  { id: "ToplamSaat", label: "Toplam Çalışılan Saat", alanlar: ["ToplamSaat"], tip: "saat" },
  { id: "ToplamMesai", label: "Toplam Mesai", alanlar: ["ToplamFM", "ToplamRM", "ToplamDM"], tip: "saat" },
  { id: "ToplamFM", label: "Fazla Mesai", alanlar: ["ToplamFM"], tip: "saat" },
  { id: "GenelTatilMesai", label: "Genel Tatil Mesai", alanlar: ["ToplamRM", "ToplamDM"], tip: "saat" },
  { id: "ToplamGun", label: "Normal Gün", alanlar: ["ToplamGun"], tip: "gun" },
  { id: "ToplamHT", label: "Hafta Tatili", alanlar: ["ToplamHT"], tip: "gun" },
  { id: "ToplamGT", label: "Genel Tatil", alanlar: ["ToplamGT"], tip: "gun" },
  { id: "ToplamYI", label: "Yıllık İzin", alanlar: ["ToplamYI"], tip: "gun" },
  { id: "ToplamRP", label: "Raporlu", alanlar: ["ToplamRP"], tip: "gun" },
  { id: "ToplamUI", label: "Ücretsiz İzin", alanlar: ["ToplamUI"], tip: "gun" },
  { id: "ToplamMI", label: "Mazeret İzni", alanlar: ["ToplamMI"], tip: "gun" },
  { id: "UcretliIzin", label: "Ücretli İzin", alanlar: ["ToplamEI", "ToplamDI", "ToplamCI"], tip: "gun" },
  { id: "GunSayisi", label: "Toplam Çalışma Günü", alanlar: ["GunSayisi"], tip: "gun" },
  { id: "SgkGunSayisi", label: "Toplam Net Çalışma Gün", alanlar: ["SgkGunSayisi"], tip: "gun" },
];

/** Boş ya da sayı olmayan alanlar 0 sayılır */
export function toplamDeger(
  row: PuantajSelectResponseType,
  alanlar: ToplamKolonu["alanlar"],
): number {
  return alanlar.reduce((toplam, alan) => {
    const sayi = Number(row[alan]);
    return toplam + (Number.isFinite(sayi) ? sayi : 0);
  }, 0);
}

export function toplamFormat(sayi: number, tip: ToplamKolonu["tip"]): string {
  // Ondalık toplamada oluşan 0.30000000000000004 gibi artıklar gösterilmesin
  if (tip === "gun") return String(Math.round(sayi * 100) / 100);
  const toplamDakika = Math.round(sayi * 60);
  const saat = Math.trunc(toplamDakika / 60);
  const dakika = Math.abs(toplamDakika % 60);
  return `${saat}:${String(dakika).padStart(2, "0")}`;
}
