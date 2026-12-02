import { format, isToday, isTomorrow } from "date-fns";
import { tr } from "date-fns/locale";

import { parseYerel } from "@/modules/core/lib/ajanda";
import type { CrmDashboardAylikRow, CrmDashboardKpi } from "@/modules/crm/types/dashboard";
import { formatMoney } from "@/lib/format";
import { gunFormat } from "@/modules/crm/lib/teklif";

/** Listelerde kartta gösterilen satır sayısı; kalanı "+N daha" olarak yazılır. */
export const DASHBOARD_LISTE_LIMIT = 6;

export const tl = (v: number | null | undefined) => `${formatMoney(v ?? 0)} ₺`;

const tamSayi = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 });
const kisa = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Kartta büyük puntoyla sağda durduğu için kısa tutar: 9.999'a kadar tam
 * ("8.450 ₺"), üstü kısaltılmış ("84,5 B ₺", "1,2 Mn ₺"). Tam tutar ilgili sayfada.
 */
export const kisaTl = (v: number | null | undefined) => {
  const n = Number(v ?? 0);
  return `${Math.abs(n) < 10_000 ? tamSayi.format(n) : kisa.format(n)} ₺`;
};

/** Bu ay / geçen ay aynı dönem. Geçen ay 0 ise oran anlamsız → null. */
export function ciroDegisimi(k: CrmDashboardKpi) {
  if (!k.GecenAyAyniDonemCiroTL) return null;
  return Math.round(((k.BuAyCiroTL - k.GecenAyAyniDonemCiroTL) / k.GecenAyAyniDonemCiroTL) * 100);
}

/** Kabul / (Kabul + Red), son 90 gün. Yanıtlanan teklif yoksa null. */
export function kazanmaOrani(k: CrmDashboardKpi) {
  const toplam = k.Kabul90Sayisi + k.Red90Sayisi;
  return toplam ? Math.round((k.Kabul90Sayisi / toplam) * 100) : null;
}

/** Grafik için "Ara 25" gibi kısa ay etiketi. */
export const aylikSeri = (rows: CrmDashboardAylikRow[]) =>
  rows.map((r) => ({
    Etiket: format(new Date(r.Yil, r.Ay - 1, 1), "MMM yy", { locale: tr }),
    CiroTL: Number(r.CiroTL) || 0,
    TahsilatTL: Number(r.TahsilatTL) || 0,
  }));

/** "Bugün 14:30", "Yarın 09:00", "28.11 14:30"; saatsiz → sadece gün. */
export function zamanMetni(v: string | null | undefined, saatVar = true) {
  const d = parseYerel(v);
  if (!d) return "-";
  const saat = saatVar ? ` ${format(d, "HH:mm")}` : "";
  if (isToday(d)) return `Bugün${saat}`;
  if (isTomorrow(d)) return `Yarın${saat}`;
  return `${format(d, "dd.MM")}${saat}`;
}

/** Bitişe kalan gün → "3 gün kaldı" / "Bugün bitiyor" / "5 gün geçti". */
export function kalanGunMetni(gun: number, bitis: string) {
  if (gun > 0) return `${gun} gün kaldı`;
  if (gun === 0) return "Bugün bitiyor";
  return `${-gun} gün geçti · ${gunFormat(bitis)}`;
}

/** "+N daha" alt bilgisi. */
export const fazlasi = (toplam: number) =>
  toplam > DASHBOARD_LISTE_LIMIT ? `+${toplam - DASHBOARD_LISTE_LIMIT} kayıt daha` : null;
