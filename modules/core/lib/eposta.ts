import type { ComponentProps } from "react";

import type { Badge } from "@/components/ui/badge";
import type { EpostaLogDurum, EpostaLogRow, YenilemeSonucDurum } from "@/modules/core/types/eposta";

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

export const EPOSTA_LOG_DURUM: Record<EpostaLogDurum, { label: string; variant: BadgeVariant }> = {
  1: { label: "Gönderiliyor", variant: "warning" },
  2: { label: "Gönderildi", variant: "success" },
  3: { label: "Hata", variant: "danger" },
};

const EPOSTA = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

/** "a@x.com, b@y.com; c@z.com" → adres listesi (route'taki ayrıştırmayla aynı). */
export const epostaAdresleri = (v: string | null | undefined) =>
  String(v ?? "")
    .split(/[,;\s]+/)
    .map((a) => a.trim())
    .filter(Boolean);

/** Listedeki ilk geçersiz adres (yoksa null). */
export const gecersizAdres = (adresler: string[]) => adresler.find((a) => !EPOSTA.test(a)) ?? null;

/** Log satırındaki ek adları (EkBilgi JSON). */
export function logEkAdlari(l: Pick<EpostaLogRow, "EkBilgi">): string[] {
  if (!l.EkBilgi) return [];
  try {
    const v = JSON.parse(l.EkBilgi);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

/** Kural günü (bitişe göre) → "30 gün kala", "Bitiş günü", "Bittikten 1 gün sonra". */
export function gunFarkiMetni(gunFarki: number) {
  if (gunFarki < 0) return `${-gunFarki} gün kala`;
  if (gunFarki === 0) return "Bitiş günü";
  return `Bittikten ${gunFarki} gün sonra`;
}

/** Tarama satırının durumu (Sistem → E-posta Otomasyonları). */
export const YENILEME_SONUC_DURUM: Record<YenilemeSonucDurum, { label: string; variant: BadgeVariant }> = {
  gonderilecek: { label: "Gönderilecek", variant: "info" },
  gonderildi: { label: "Gönderildi", variant: "success" },
  eposta_yok: { label: "E-posta yok", variant: "warning" },
  zaten_gonderildi: { label: "Zaten gönderilmiş", variant: "gray" },
  hata: { label: "Hata", variant: "danger" },
};
