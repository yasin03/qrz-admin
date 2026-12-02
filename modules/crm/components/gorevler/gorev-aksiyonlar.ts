import { CircleDot, Eye, Pencil, Trash2 } from "lucide-react";

import type { RowAction } from "@/components/customs/RowActions";
import { GOREV_DURUM, GOREV_DURUMLARI, gorevIzin } from "@/modules/crm/lib/gorev";
import type { CrmGorevDurum, CrmGorevRow, DbId } from "@/modules/crm/types/gorev";

/**
 * Liste satırı ve pano kartı için ortak menü. Durum geçişleri de burada:
 * Pano'da sürükleyemeyen (dokunmatik / klavye) kullanıcı durumu buradan değiştirir.
 */
export function gorevSatirAksiyonlari(h: {
  benimID: DbId | null | undefined;
  onGoruntule: (g: CrmGorevRow) => void;
  onDuzenle: (g: CrmGorevRow) => void;
  onDurum: (g: CrmGorevRow, durum: CrmGorevDurum) => void;
  onSil: (g: CrmGorevRow) => void;
}): RowAction<CrmGorevRow>[] {
  const duzenle = (g: CrmGorevRow) => gorevIzin(g, h.benimID).duzenle;
  return [
    { label: "Görüntüle", icon: Eye, onClick: h.onGoruntule },
    { label: "Düzenle", icon: Pencil, hidden: (g) => !duzenle(g), onClick: h.onDuzenle },
    { divider: true },
    ...GOREV_DURUMLARI.map(
      (d): RowAction<CrmGorevRow> => ({
        label: `${GOREV_DURUM[d].label} yap`,
        icon: CircleDot,
        hidden: (g) => g.Durum === d || !duzenle(g),
        onClick: (g) => h.onDurum(g, d),
      }),
    ),
    { divider: true },
    {
      label: "Sil",
      icon: Trash2,
      variant: "danger",
      hidden: (g) => !gorevIzin(g, h.benimID).sil,
      onClick: h.onSil,
    },
  ];
}
