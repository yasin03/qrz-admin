"use client";

import { useMemo } from "react";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";
import { CalendarCheck, ListChecks, MessageSquare, Paperclip } from "lucide-react";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { RowActions, type RowAction } from "@/components/customs/RowActions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  GOREV_DURUM,
  GOREV_ONCELIK,
  VARSAYILAN_PROJE_RENGI,
  gorevSonTarihFormat,
  gorevSonTarihMetni,
} from "@/modules/crm/lib/gorev";
import type { CrmGorevRow } from "@/modules/crm/types/gorev";

import { SorumluAvatarlari } from "./SorumluAvatarlari";

type Props = {
  gorevler: CrmGorevRow[];
  loading: boolean;
  aksiyonlar: RowAction<CrmGorevRow>[];
  onSec: (g: CrmGorevRow) => void;
  /** "Tüm görevler"de proje kolonu görünür. */
  projeKolonu: boolean;
  emptyMessage: string;
  onRetry?: () => void;
  pageResetKey: string;
  columnVisibility: VisibilityState;
  onColumnVisibilityChange: (v: VisibilityState) => void;
};

/** Görevlerin tablo görünümü. Arama / filtre üst bileşende uygulanır. */
export function GorevListesi({
  gorevler,
  loading,
  aksiyonlar,
  onSec,
  projeKolonu,
  emptyMessage,
  onRetry,
  pageResetKey,
  columnVisibility,
  onColumnVisibilityChange,
}: Props) {
  const columns = useGorevKolonlari(aksiyonlar, projeKolonu);

  return (
    <CustomDataTable
      data={gorevler}
      columns={columns}
      loading={loading}
      getRowId={(g) => String(g.IDCrmGorev)}
      onRowClick={onSec}
      pageResetKey={pageResetKey}
      columnVisibilityValue={columnVisibility}
      onColumnVisibilityValueChange={onColumnVisibilityChange}
      emptyMessage={emptyMessage}
      onRetry={onRetry}
    />
  );
}

/** Kolon tanımları; kolon görünürlüğü menüsü de bunları kullanır. */
export function useGorevKolonlari(aksiyonlar: RowAction<CrmGorevRow>[], projeKolonu: boolean) {
  return useMemo<ColumnDef<CrmGorevRow>[]>(
    () => [
      {
        id: "actions",
        size: 50,
        header: "",
        enableSorting: false,
        cell: ({ row }) => <RowActions row={row.original} actions={aksiyonlar} />,
      },
      {
        accessorKey: "Baslik",
        header: "Görev",
        cell: ({ row }) => {
          const g = row.original;
          return (
            <div className="min-w-0 space-y-0.5">
              <p className={cn("line-clamp-2 font-medium", g.Durum >= 3 && "text-muted-foreground line-through")}>
                {g.Baslik}
              </p>
              <GorevSayaclari g={g} />
            </div>
          );
        },
      },
      ...(projeKolonu
        ? [
            {
              id: "Proje",
              accessorFn: (g: CrmGorevRow) => g.ProjeAdi,
              header: "Proje",
              cell: ({ row }: { row: { original: CrmGorevRow } }) => (
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: row.original.ProjeRenk || VARSAYILAN_PROJE_RENGI }}
                  />
                  {row.original.ProjeAdi}
                </span>
              ),
            } satisfies ColumnDef<CrmGorevRow>,
          ]
        : []),
      {
        id: "Oncelik",
        accessorFn: (g) => g.Oncelik,
        header: "Öncelik",
        cell: ({ row }) => {
          const o = GOREV_ONCELIK[row.original.Oncelik];
          return <Badge variant={o.variant}>{o.label}</Badge>;
        },
      },
      {
        id: "SonTarih",
        accessorFn: (g) => g.SonTarih ?? "",
        header: "Son Tarih",
        cell: ({ row }) => {
          const g = row.original;
          if (!g.SonTarih) return <span className="text-muted-foreground">-</span>;
          const metin = gorevSonTarihMetni(g);
          return (
            <div className="whitespace-nowrap">
              <p className={cn(g.Gecikmis && "font-medium text-destructive")}>{gorevSonTarihFormat(g)}</p>
              {metin && (
                <p className={cn("text-xs", g.Gecikmis ? "text-destructive" : "text-muted-foreground")}>{metin}</p>
              )}
            </div>
          );
        },
      },
      {
        id: "Sorumlular",
        accessorFn: (g) => g.SorumluListesi.map((s) => s.Ad).join(", "),
        header: "Sorumlular",
        enableSorting: false,
        cell: ({ row }) => <SorumluAvatarlari sorumlular={row.original.SorumluListesi} />,
      },
      {
        id: "Durum",
        accessorFn: (g) => g.Durum,
        header: "Durum",
        cell: ({ row }) => {
          const d = GOREV_DURUM[row.original.Durum];
          return <Badge variant={d.variant}>{d.label}</Badge>;
        },
      },
      {
        id: "Olusturan",
        accessorFn: (g) => g.Ad ?? g.KullaniciAdi ?? "",
        header: "Oluşturan",
        cell: ({ getValue }) => <span className="whitespace-nowrap">{(getValue() as string) || "-"}</span>,
      },
    ],
    [aksiyonlar, projeKolonu],
  );
}

/** Başlık altındaki küçük göstergeler: madde ilerlemesi, yorum, belge, takvim. */
export function GorevSayaclari({ g, className }: { g: CrmGorevRow; className?: string }) {
  const parcalar = [
    g.MaddeSayisi > 0 && (
      <span
        key="m"
        className={cn("flex items-center gap-1", g.TamamlananMaddeSayisi === g.MaddeSayisi && "text-green-600 dark:text-green-400")}
        title="Alt maddeler"
      >
        <ListChecks className="size-3.5" />
        {g.TamamlananMaddeSayisi}/{g.MaddeSayisi}
      </span>
    ),
    g.YorumSayisi > 0 && (
      <span key="y" className="flex items-center gap-1" title="Yorumlar">
        <MessageSquare className="size-3.5" />
        {g.YorumSayisi}
      </span>
    ),
    g.DosyaSayisi > 0 && (
      <span key="d" className="flex items-center gap-1" title="Belgeler">
        <Paperclip className="size-3.5" />
        {g.DosyaSayisi}
      </span>
    ),
    g.AjandadaVar && (
      <span key="a" className="flex items-center" title="Takvimde">
        <CalendarCheck className="size-3.5" />
      </span>
    ),
  ].filter(Boolean);

  if (!parcalar.length) return null;
  return <div className={cn("flex items-center gap-2.5 text-xs text-muted-foreground", className)}>{parcalar}</div>;
}
