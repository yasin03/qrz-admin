"use client";

import { EpostaGonderDialog } from "@/modules/core/components/eposta/EpostaGonderDialog";
import { CRM_AKTIVITE_LIST_QUERY_KEY, CRM_KISI_LIST_QUERY_KEY } from "@/modules/crm/hooks/use-kisiler";
import {
  CRM_TEKLIF_DETAY_QUERY_KEY,
  CRM_TEKLIF_LIST_QUERY_KEY,
  CRM_TEKLIF_REVIZYON_QUERY_KEY,
} from "@/modules/crm/hooks/use-teklif";
import type { TeklifRow } from "@/modules/crm/types/teklif";

export type EpostaTeklif = Pick<TeklifRow, "IDCrmTeklif" | "TeklifNoTam" | "KisiAdi" | "Durum">;

type Props = {
  /** Verilince açılır. */
  teklif: EpostaTeklif | null;
  onOpenChange: (open: boolean) => void;
};

// Taslak gönderilince durumu Gönderildi olur, kişiye aktivite düşer.
const YENILENECEK = [
  CRM_TEKLIF_LIST_QUERY_KEY,
  CRM_TEKLIF_DETAY_QUERY_KEY,
  CRM_TEKLIF_REVIZYON_QUERY_KEY,
  CRM_KISI_LIST_QUERY_KEY,
  CRM_AKTIVITE_LIST_QUERY_KEY,
];

/** Teklifi PDF ekiyle e-postayla gönderir (ortak EpostaGonderDialog, olay TEKLIF_GONDER). */
export function TeklifEpostaDialog({ teklif, onOpenChange }: Props) {
  return (
    <EpostaGonderDialog
      kaynak={teklif ? { OlayKodu: "TEKLIF_GONDER", Parametreler: { IDCrmTeklif: teklif.IDCrmTeklif } } : null}
      onOpenChange={onOpenChange}
      baslik={`Teklifi E-postayla Gönder${teklif ? ` — ${teklif.TeklifNoTam}` : ""}`}
      aciklama={
        teklif?.Durum === 0
          ? "Teklif PDF olarak eklenir. Gönderilince teklif \"Gönderildi\" olur ve artık düzenlenemez."
          : "Teklif PDF olarak eklenir. Teklifin durumu değişmez."
      }
      yenilenecekKeyler={YENILENECEK}
    />
  );
}
