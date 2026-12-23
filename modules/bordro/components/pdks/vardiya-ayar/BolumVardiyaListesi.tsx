"use client";

import { useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";

import { Badge } from "@/components/ui/badge";
import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { RowActions } from "@/components/customs/RowActions";
import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { useBolumVardiyaList, useDeleteBolumVardiya } from "@/modules/bordro/hooks/use-pdks";
import { BolumVardiyaSaat } from "@/modules/bordro/types/pdks";
import { formatSaat } from "@/lib/format";
import { formatHaftaTatili } from "./VardiyaFormFields";

type Props = {
  idBolum: number | null;
  enabled: boolean;
  onDuzenle: (kayit: BolumVardiyaSaat) => void;
};

const BolumVardiyaListesi = ({ idBolum, enabled, onDuzenle }: Props) => {
  const [silinecekId, setSilinecekId] = useState<number | null>(null);

  const { data: vardiyaListesi = [], isLoading } = useBolumVardiyaList(
    idBolum,
    enabled,
  );
  const deleteVardiya = useDeleteBolumVardiya();

  const handleDeleteConfirm = () => {
    if (silinecekId === null) return;

    deleteVardiya.mutate(
      { IDBolumVardiyaSaat: silinecekId },
      {
        onSuccess: () => {
          toast.success("Vardiya saati silindi");
          setSilinecekId(null);
        },
        onError: () => {
          toast.error("Vardiya saati silinemedi", {
            description: "Lütfen daha sonra tekrar deneyiniz.",
          });
        },
      },
    );
  };

  const columns: ColumnDef<BolumVardiyaSaat>[] = useMemo(
    () => [
      {
        id: "actions",
        size: 30,
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          return (
            <RowActions
              row={row.original}
              actions={[
                {
                  label: "Düzenle",
                  icon: Pencil,
                  onClick: (r) => onDuzenle(r),
                },
                {
                  label: "Sil",
                  icon: Trash2,
                  variant: "danger",
                  onClick: (r) => setSilinecekId(r.IDBolumVardiyaSaat),
                },
              ]}
            />
          );
        },
      },
      { accessorKey: "VardiyaAdi", header: "Vardiya Adı" },
      {
        accessorKey: "BaslamaSaati",
        header: "Başlama",
        cell: ({ row }) => formatSaat(row.original.BaslamaSaati) || "-",
      },
      {
        accessorKey: "BitisSaati",
        header: "Bitiş",
        cell: ({ row }) => formatSaat(row.original.BitisSaati) || "-",
      },
      {
        accessorKey: "Gece",
        header: "Gece",
        cell: ({ row }) => (
          <Badge variant={row.original.Gece ? "danger" : "secondary"}>
            {row.original.Gece ? "Evet" : "Hayır"}
          </Badge>
        ),
      },
      {
        accessorKey: "ToplamMolaSuresi",
        header: "Toplam Mola",
        cell: ({ row }) => formatSaat(row.original.ToplamMolaSuresi) || "-",
      },
      {
        accessorKey: "HaftaTatilGunu",
        header: "Hafta Tatili",
        cell: ({ row }) => formatHaftaTatili(row.original.HaftaTatilGunu),
      },
    ],
    [onDuzenle],
  );

  if (!idBolum) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        Vardiya saatlerini görmek için lütfen bir bölüm seçiniz.
      </p>
    );
  }

  return (
    <>
      <CustomDataTable
        data={vardiyaListesi}
        columns={columns}
        loading={isLoading}
        onRowClick={onDuzenle}
        getRowId={(row) => String(row.IDBolumVardiyaSaat)}
        pagination
        emptyMessage="Vardiya saati kaydı bulunamadı."
      />

      <ConfirmDialog
        open={silinecekId !== null}
        onOpenChange={(open) => !open && setSilinecekId(null)}
        title="Vardiya saatini sil"
        description="Bu vardiya saati kaydı kalıcı olarak silinecek. Bu işlem geri alınamaz. Onaylıyor musunuz?"
        variant="danger"
        confirmLabel="Sil"
        isLoading={deleteVardiya.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
};

export default BolumVardiyaListesi;
