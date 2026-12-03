import {
  addDays,
  differenceInCalendarDays,
  endOfMonth,
  format,
  parse,
  startOfMonth,
  startOfYear,
  subMonths,
  subYears,
} from "date-fns";
import { tr } from "date-fns/locale";
import type { ComponentProps } from "react";

import type { Badge } from "@/components/ui/badge";

import { gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmRaporAy, CrmRaporDonem } from "@/modules/crm/types/rapor";

/* ------------------------------------------------------------------ */
/* Dönem                                                               */
/* ------------------------------------------------------------------ */

export const RAPOR_DONEMLERI = [
  { value: "buAy", label: "Bu ay" },
  { value: "gecenAy", label: "Geçen ay" },
  { value: "son3Ay", label: "Son 3 ay" },
  { value: "son6Ay", label: "Son 6 ay" },
  { value: "buYil", label: "Bu yıl" },
  { value: "gecenYil", label: "Geçen yıl" },
  { value: "ozel", label: "Özel aralık" },
] as const;

export type RaporDonemTipi = (typeof RAPOR_DONEMLERI)[number]["value"];

/** Raporlar açılınca seçili dönem: yıl içindeki eğilim tek bakışta görünsün. */
export const RAPOR_DONEM_VARSAYILAN: RaporDonemTipi = "buYil";

/** API ile aynı sınır (route.js → EN_FAZLA_GUN). */
export const RAPOR_EN_FAZLA_GUN = 3 * 366;

const f = (t: Date) => format(t, "yyyy-MM-dd");

/**
 * Dönem → "yyyy-MM-dd" aralığı (dahil). Bitiş bugünle sınırlanmaz: "bu yıl"
 * 31 Aralık'a kadar gider, aylık seride gelecek aylar boş görünür.
 * "ozel" → boş (tarihler kullanıcıdan).
 */
export function raporDonemAraligi(d: RaporDonemTipi, bugun = new Date()): CrmRaporDonem {
  switch (d) {
    case "buAy":
      return { Baslangic: f(startOfMonth(bugun)), Bitis: f(endOfMonth(bugun)) };
    case "gecenAy": {
      const g = subMonths(bugun, 1);
      return { Baslangic: f(startOfMonth(g)), Bitis: f(endOfMonth(g)) };
    }
    case "son3Ay":
      return { Baslangic: f(startOfMonth(subMonths(bugun, 2))), Bitis: f(endOfMonth(bugun)) };
    case "son6Ay":
      return { Baslangic: f(startOfMonth(subMonths(bugun, 5))), Bitis: f(endOfMonth(bugun)) };
    case "buYil":
      return { Baslangic: f(startOfYear(bugun)), Bitis: `${bugun.getFullYear()}-12-31` };
    case "gecenYil": {
      const y = subYears(bugun, 1).getFullYear();
      return { Baslangic: `${y}-01-01`, Bitis: `${y}-12-31` };
    }
    default:
      return { Baslangic: "", Bitis: "" };
  }
}

const gun = (v: string) => parse(v, "yyyy-MM-dd", new Date());

/** Özel aralık hatası; geçerliyse null. */
export function donemHatasi(d: CrmRaporDonem) {
  if (!d.Baslangic || !d.Bitis) return "Başlangıç ve bitiş tarihini seçin.";
  if (d.Bitis < d.Baslangic) return "Bitiş tarihi başlangıçtan önce olamaz.";
  if (differenceInCalendarDays(gun(d.Bitis), gun(d.Baslangic)) > RAPOR_EN_FAZLA_GUN) {
    return "Rapor aralığı en fazla 3 yıl olabilir.";
  }
  return null;
}

export const donemMetni = (d: CrmRaporDonem) => `${gunFormat(d.Baslangic)} – ${gunFormat(d.Bitis)}`;

/** SP'deki karşılaştırma dönemi: hemen önceki eşit uzunluktaki aralık. */
export function oncekiDonem(d: CrmRaporDonem): CrmRaporDonem {
  const uzunluk = differenceInCalendarDays(gun(d.Bitis), gun(d.Baslangic)) + 1;
  return {
    Baslangic: f(addDays(gun(d.Baslangic), -uzunluk)),
    Bitis: f(addDays(gun(d.Baslangic), -1)),
  };
}

/* ------------------------------------------------------------------ */
/* Hesaplar ve biçim                                                   */
/* ------------------------------------------------------------------ */

/** Önceki döneme göre % değişim; önceki 0 ise null (oran anlamsız). */
export function degisim(simdi: number, onceki: number) {
  if (!onceki) return null;
  return Math.round(((simdi - onceki) / onceki) * 100);
}

/** "önceki döneme göre +%12" / "önceki dönemde kayıt yok" */
export function degisimMetni(simdi: number, onceki: number) {
  const d = degisim(simdi, onceki);
  if (d == null) return "önceki dönemde kayıt yok";
  return `önceki döneme göre ${d >= 0 ? "+" : ""}%${d}`;
}

/** pay / payda yüzdesi; payda 0 ise null. */
export const oran = (pay: number, payda: number) => (payda ? Math.round((pay / payda) * 100) : null);

export const oranMetni = (v: number | null) => (v == null ? "-" : `%${v}`);

/** Aylık grafik ekseni: "Oca 26". */
export const ayEtiketi = (r: CrmRaporAy) =>
  format(new Date(r.Yil, r.Ay - 1, 1), "MMM yy", { locale: tr });

/* ------------------------------------------------------------------ */
/* Paket bitiş raporu                                                  */
/* ------------------------------------------------------------------ */

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

/**
 * Bitişe kalan güne göre gruplar (sınırlar dahil). Sıra aciliyet sırasıdır;
 * renkler kartta ve rozetle birlikte kullanılır, tek başına anlam taşımaz.
 */
export const PAKET_ARALIKLARI = [
  { key: "dolmus", label: "Süresi dolmuş", min: -Infinity, max: -1, renk: "#DC2626", variant: "danger" },
  { key: "g10", label: "0–10 gün", min: 0, max: 10, renk: "#EA580C", variant: "orange" },
  { key: "g20", label: "11–20 gün", min: 11, max: 20, renk: "#D97706", variant: "warning" },
  { key: "g30", label: "21–30 gün", min: 21, max: 30, renk: "#CA8A04", variant: "warning" },
  { key: "g60", label: "31–60 gün", min: 31, max: 60, renk: "#2563EB", variant: "info" },
  { key: "g60p", label: "60 günden fazla", min: 61, max: Infinity, renk: "#059669", variant: "success" },
] as const satisfies readonly { key: string; label: string; min: number; max: number; renk: string; variant: BadgeVariant }[];

export type PaketAralikKey = (typeof PAKET_ARALIKLARI)[number]["key"];

export const paketAraligi = (kalanGun: number) =>
  PAKET_ARALIKLARI.find((a) => kalanGun >= a.min && kalanGun <= a.max) ?? PAKET_ARALIKLARI[PAKET_ARALIKLARI.length - 1];

/** Süresi dolmuşlar ne kadar geriye gösterilsin (SP @GecmisGun). */
export const PAKET_GECMIS_SECENEKLERI = [
  { value: "30", label: "Son 30 günde dolanlar" },
  { value: "90", label: "Son 90 günde dolanlar" },
  { value: "365", label: "Son 1 yılda dolanlar" },
  { value: "tumu", label: "Tüm süresi dolanlar" },
] as const;

export type PaketGecmisSecenek = (typeof PAKET_GECMIS_SECENEKLERI)[number]["value"];

/** Kaybedilmiş eski müşteriler listeyi doldurmasın diye varsayılan 90 gün. */
export const PAKET_GECMIS_VARSAYILAN: PaketGecmisSecenek = "90";

export const paketGecmisGun = (v: PaketGecmisSecenek) => (v === "tumu" ? null : Number(v));

/* ------------------------------------------------------------------ */
/* Tahsilat ve alacak raporu                                           */
/* ------------------------------------------------------------------ */

/** Alacak yaşı aralıkları (SP ile aynı sınırlar). Eskidikçe rozet koyulaşır. */
export const YAS_ARALIGI: Record<1 | 2 | 3 | 4, { label: string; variant: BadgeVariant }> = {
  1: { label: "0–30 gün", variant: "gray" },
  2: { label: "31–60 gün", variant: "warning" },
  3: { label: "61–90 gün", variant: "orange" },
  4: { label: "90 günden eski", variant: "danger" },
};
