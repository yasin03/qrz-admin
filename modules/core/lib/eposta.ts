import type { ComponentProps } from "react";

import type { Badge } from "@/components/ui/badge";
import type { EpostaLogDurum, EpostaLogRow } from "@/modules/core/types/eposta";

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
