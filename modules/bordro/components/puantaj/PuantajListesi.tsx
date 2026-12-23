"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { TEMIZLE_CODE, type AktifPuantajAraci } from "./PuantajToolbar";
import {
  PuantajSelectRequestType,
  PuantajSelectResponseType,
} from "@/modules/bordro/types/puantaj";
import {
  usePuantajList,
  useUpdatePuantaj,
  useDeletePuantaj,
} from "@/modules/bordro/hooks/use-puantaj";
import { cn } from "@/lib/utils";
import { useSubeVardiyaList } from "@/modules/bordro/hooks/use-pdks";
import {
  getHaftaBilgisi,
  getPuantajBadge,
  parseHaftaTatilGunleri,
} from "./puantaj-helpers";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import PuantajToolbar from "./PuantajToolbar";
import { usePersonelSabitTanimlar } from "@/modules/bordro/hooks/use-sabit-tanimlar";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { CustomColumnVisibility } from "@/components/customs/CustomColumnVisibility";
import { ExportColumn } from "@/components/export/types";
import { ExportMenu } from "@/components/export/ExportMenu";
import PuantajTopluIslemMenu from "./PuantajTopluIslemMenu";
import PuantajTopluGirisModal from "./PuantajTopluGirisModal";
import PuantajDrawer from "./PuantajDrawer";
import { ayGunSayisi, getPuantajDurumu } from "./puantaj-durum";
import {
  TOPLAM_KOLONLARI,
  toplamDeger,
  toplamFormat,
} from "./puantaj-toplamlar";
import { Button } from "@/components/ui/button";

type Props = {
  selectParams: PuantajSelectRequestType;
  enabled: boolean;
};

const SELECT_WIDTH = 40;
const PERSONEL_WIDTH = 220;

const PERSONEL_CELL_BASE =
  "sticky z-20 border-r border-border shadow-[2px_0_4px_rgba(0,0,0,0.06)]";
// Hücre sola sabit olduğu için arka plan opak olmalı: tema rengi zeminle
// karıştırılıyor (dark mode'da --success/--destructive koyu tonlarıyla).
const PUANTAJ_DURUM_BG = {
  eksik: "bg-[color-mix(in_oklch,var(--destructive)_10%,var(--background))]",
  tamam: "bg-[color-mix(in_oklch,var(--success)_10%,var(--background))]",
} as const;
const BOS_TUR = "BOŞ";

type SilmeModu ={ type: "selected"; ids: string[] } | { type: "all" } | null;

const PuantajListesi = ({ selectParams, enabled }: Props) => {
  const {
    data: puantajData = [],
    isLoading: isPuantajLoading,
    isError: isPuantajError,
  } = usePuantajList(selectParams, enabled);
  const { izinTipleri } = usePersonelSabitTanimlar();
  const { mutateAsync: updatePuantaj, isPending: isUpdating } =
    useUpdatePuantaj();
  const { mutateAsync: deletePuantaj, isPending: isDeleting } =
    useDeletePuantaj();
  const [activeTool, setActiveTool] = useState<AktifPuantajAraci | null>(null);
  const [topluGirisOpen, setTopluGirisOpen] = useState(false);
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(
    "puantaj-kolonlar", // localStorage anahtarı, kalıcı olsun istiyorsanız
  );
  const isPending = isUpdating || isDeleting;
  const [searchText, setSearchText] = useState("");
  const [selectedRows, setSelectedRows] = useState<PuantajSelectResponseType[]>(
    [],
  );
  const [silmeModu, setSilmeModu] = useState<SilmeModu>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);

  // Drawer listeden güncel kaydı okur; hücre düzenlenince de tazelenir
  const drawerKayit = useMemo(
    () =>
      drawerId === null
        ? null
        : (puantajData.find((p) => String(p.IDSubePersonel) === drawerId) ?? null),
    [drawerId, puantajData],
  );

  const filteredData = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase("tr-TR");
    if (!query) return puantajData;
    return puantajData.filter((puantaj) => {
      return (
        puantaj.Ad?.toLocaleLowerCase("tr-TR").includes(query) ||
        puantaj.Soyad?.toLocaleLowerCase("tr-TR").includes(query) ||
        puantaj.AdSoyad?.toLocaleLowerCase("tr-TR").includes(query) ||
        puantaj.SicilNo?.toLocaleLowerCase("tr-TR").includes(query) ||
        puantaj.TcKimlikNo?.toLocaleLowerCase("tr-TR").includes(query)
      );
    });
  }, [puantajData, searchText]);

  const gunSayisi = useMemo(() => {
    const yil = Number(selectParams.Yil);
    const ay = Number(selectParams.Ay);
    if (!yil || !ay) return 31;
    return new Date(yil, ay, 0).getDate();
  }, [selectParams.Yil, selectParams.Ay]);

  // Hafta tatili günleri şubenin vardiya tanımından (ilk kayıt, PDKS'deki
  // varsayılan saatlerle aynı kayıt) gelir; tanım yoksa Pazar.
  const { data: vardiyaListesi, isLoading: vardiyaYukleniyor } =
    useSubeVardiyaList(enabled);
  const tatilGunleri = useMemo(
    () =>
      vardiyaYukleniyor
        ? [] // yüklenirken Pazar'ı boyayıp sonra değiştirmesin
        : parseHaftaTatilGunleri(vardiyaListesi?.[0]?.HaftaTatilGunu),
    [vardiyaYukleniyor, vardiyaListesi],
  );

  // Doluluk kontrolü için: geçersiz dönemde null (renk yok); yukarıdaki
  // gunSayisi ise kolon çizimi için 31'e düşüyor.
  const durumGunSayisi = useMemo(
    () => ayGunSayisi(selectParams.Yil, selectParams.Ay),
    [selectParams.Yil, selectParams.Ay],
  );

  const handleHucreClick = (
    kayit: PuantajSelectResponseType,
    gunNo: number,
  ) => {
    if (!activeTool) {
      toast.info("Önce sağ üst menüden bir işlem seçin.");
      return;
    }

    // "Kayıt Sil" modu artık tıklanan tek hücreyi temizliyor (BOŞ koduyla update)
    const tur = activeTool.tur === TEMIZLE_CODE ? BOS_TUR : activeTool.tur;
    const saat = activeTool.tur === TEMIZLE_CODE ? "0" : activeTool.saat;

    updatePuantaj({
      IDSubePersonel: kayit.IDSubePersonel,
      Yil: kayit.Yil,
      Ay: kayit.Ay,
      Gun: String(gunNo),
      Saat: saat,
      Tur: tur,
    }).catch((error) => {
      console.error(error);
      toast.error("Puantaj güncellenirken hata oluştu.");
    });
  };

  const handleTopluGirisSubmit = async ({
    ids,
    gunler,
    tool,
  }: {
    ids: string[];
    gunler: number[];
    tool: AktifPuantajAraci;
  }) => {
    const tur = tool.tur === TEMIZLE_CODE ? BOS_TUR : tool.tur;
    const saat = tool.tur === TEMIZLE_CODE ? "0" : tool.saat;

    try {
      await updatePuantaj({
        IDSubePersonel: ids.join("-"),
        Yil: selectParams.Yil,
        Ay: selectParams.Ay,
        Gun: gunler.join("-"),
        Saat: saat,
        Tur: tur,
      });
      toast.success(
        `${ids.length} personel için ${gunler.length} günlük toplu giriş yapıldı.`,
      );
    } catch (error) {
      console.error(error);
      toast.error("Toplu giriş sırasında hata oluştu.");
    }
  };

  const handleSeciliTemizle = () => {
    if (selectedRows.length === 0) {
      toast.info("Önce en az bir satır seçin.");
      return;
    }
    setSilmeModu({
      type: "selected",
      ids: selectedRows.map((r) => String(r.IDSubePersonel)),
    });
  };

  const handleHepsiniTemizle = () => {
    setSilmeModu({ type: "all" });
  };

  const handleConfirmDelete = async () => {
    if (!silmeModu) return;
    try {
      await deletePuantaj({
        IDSube: selectParams.IDSube,
        IDBolum: selectParams.IDBolum,
        Yil: selectParams.Yil,
        Ay: selectParams.Ay,
        List: silmeModu.type === "all" ? "0" : silmeModu.ids.join("-"),
      });
      toast.success("Puantaj kayıtları silindi.");
      setSelectedRows([]);
    } catch (error) {
      console.error(error);
      toast.error("Kayıtlar silinirken hata oluştu.");
    } finally {
      setSilmeModu(null);
    }
  };

  const gunKolonlari: ExportColumn<Record<string, unknown>>[] = Array.from(
    { length: 31 },
    (_, i) => ({
      header: String(i + 1),
      accessorKey: `G${i + 1}`,
      // Ayda olmayan günler (ör. 30 Şubat) bir sonraki aya taşıp boyanmasın
      highlight:
        i + 1 <= gunSayisi &&
        getHaftaBilgisi(
          Number(selectParams.Yil),
          Number(selectParams.Ay),
          i + 1,
          tatilGunleri,
        ).isWeekend,
    }),
  );

  const exportColumns: ExportColumn<Record<string, unknown>>[] = [
    { header: "Sicil No", accessorKey: "SicilNo" },
    { header: "Ad Soyad", accessorKey: "AdSoyad" },
    { header: "Yıl", accessorKey: "Yil" },
    { header: "Ay", accessorKey: "Ay" },
    ...gunKolonlari,
    ...TOPLAM_KOLONLARI.map(
      (k): ExportColumn<Record<string, unknown>> => ({
        header: k.label,
        accessorKey: (row) =>
          toplamDeger(row as PuantajSelectResponseType, k.alanlar),
        format: "number",
        align: "center",
      }),
    ),
  ];

  const columns: ColumnDef<PuantajSelectResponseType>[] = useMemo(() => {
    const sabitColumns: ColumnDef<PuantajSelectResponseType>[] = [
      {
        id: "Personel",
        accessorKey: "AdSoyad",
        header: "Ad Soyad / T.C.K. No",
        size: PERSONEL_WIDTH,
        meta: {
          headerClassName:
            "sticky z-30 bg-background border-r border-border shadow-[2px_0_4px_rgba(0,0,0,0.06)]",
          // Eksik gün varsa kırmızı, ay tamamsa yeşil
          cellClassName: (row: PuantajSelectResponseType) => {
            const durum = getPuantajDurumu(row, durumGunSayisi);
            return cn(
              PERSONEL_CELL_BASE,
              durum ? PUANTAJ_DURUM_BG[durum] : "bg-background",
            );
          },
          stickyLeft: SELECT_WIDTH,
        },
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col items-start">
            <Button
              variant="primary"
              appearance="link"
              className="cursor-pointer h-auto max-w-full justify-start px-0 text-blue-900 underline decoration-primary/40 decoration-dotted hover:decoration-primary hover:decoration-solid"
              title="Detayları aç"
              onClick={() => setDrawerId(String(row.original.IDSubePersonel))}
            >
              <span className="truncate">{row.original.AdSoyad}</span>
            </Button>
            <span className="text-xs text-muted-foreground tabular-nums">
              {row.original.TcKimlikNo}
            </span>
          </div>
        ),
      },
    ];

    const gunColumns: ColumnDef<PuantajSelectResponseType>[] = Array.from(
      { length: gunSayisi },
      (_, i) => {
        const gunNo = i + 1;
        const key = `G${gunNo}` as keyof PuantajSelectResponseType;

        const { isWeekend, shortDay } = getHaftaBilgisi(
          Number(selectParams.Yil),
          Number(selectParams.Ay),
          gunNo,
          tatilGunleri,
        );

        return {
          id: key,
          accessorKey: key,
          header: () => (
            <div
              className={cn(
                "flex flex-col items-center justify-center leading-tight",
                isWeekend && "text-red-500",
              )}
            >
              <span className="font-medium">{gunNo}</span>
              <span className="text-[10px] font-normal">{shortDay}</span>
            </div>
          ),
          size: 40,
          enableSorting: false,
          meta: {
            // Kolon menüsünde 31 ayrı satır yerine tek "Günler" satırı;
            // kapatılınca toplam kolonları isim kolonunun yanına gelir
            visibilityGroup: "Günler",
            headerClassName: cn(
              "border-r border-border text-center",
              isWeekend && "bg-red-50 text-red-500",
            ),
            cellClassName: cn(
              "relative p-0 border-r border-border text-center hover:bg-primary/10 hover:ring-1 hover:ring-inset hover:ring-primary/40 transition-colors",
              isWeekend && "bg-red-50/50 dark:bg-red-700/30",
              activeTool?.tur === TEMIZLE_CODE &&
                "hover:bg-destructive/10 hover:ring-destructive/40",
            ),
          },
          cell: ({ row, getValue }) => {
            const value = getValue<string | null>();
            const trimmed = value?.trim();
            const kayit = row.original;
            const badge = getPuantajBadge(trimmed);

            return (
              <button
                type="button"
                disabled={isPending}
                onClick={() => handleHucreClick(kayit, gunNo)}
                className={cn(
                  "absolute inset-0 z-10 flex items-center justify-center",
                  activeTool ? "cursor-pointer" : "cursor-default",
                )}
              >
                {badge && (
                  <span
                    className={cn(
                      "inline-flex min-w-7 items-center justify-center rounded-md px-1.5 py-0.5 text-[14px] font-semibold",
                      badge.className,
                    )}
                  >
                    {badge.label}
                  </span>
                )}
              </button>
            );
          },
        };
      },
    );

    const toplamColumns: ColumnDef<PuantajSelectResponseType>[] =
      TOPLAM_KOLONLARI.map((k) => ({
        id: k.id,
        accessorFn: (row) => toplamDeger(row, k.alanlar),
        header: () => (
          <span className="block text-center text-[11px] leading-tight whitespace-normal">
            {k.label}
          </span>
        ),
        size: 84,
        enableSorting: false,
        meta: {
          label: k.label,
          headerClassName: "border-r border-border bg-muted/40 text-center",
          cellClassName:
            // Gün ve saat değerleri ortalı; sağa yaslama yalnızca tutar kolonları için
            "border-r border-border bg-muted/20 text-center tabular-nums",
        },
        cell: ({ getValue }) =>
          toplamFormat(getValue<number>(), k.tip),
      }));

    return [...sabitColumns, ...gunColumns, ...toplamColumns];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gunSayisi, durumGunSayisi, activeTool, isPending, tatilGunleri]);

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <div className="w-full sm:w-48 sm:shrink-0">
          <Input
            startIcon={<Search className="size-4" />}
            placeholder="Ara..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <PuantajTopluIslemMenu
            seciliSayisi={selectedRows.length}
            onTopluGiris={() => setTopluGirisOpen(true)}
            onSeciliTemizle={handleSeciliTemizle}
            onHepsiniTemizle={handleHepsiniTemizle}
          />

          <PuantajToolbar
            izinTipleri={izinTipleri ?? []}
            value={activeTool}
            onChange={setActiveTool}
          />

          <ExportMenu
            data={filteredData}
            exportColumns={exportColumns}
            title="Puantaj Listesi"
            fileName="puantaj-listesi"
            showImport
            onImport={(rows) => {
              // rows: Record<string, unknown>[] — Excel'den okunan ham satırlar
              // burada kendi doğrulama + toplu ekleme API çağrını yapabilirsin
              console.log("İçe aktarılan puantaj:", rows);
            }}
          />

          <CustomColumnVisibility
            columns={columns}
            value={columnVisibility}
            onChange={setColumnVisibility}
          />
        </div>
      </div>

      <CustomDataTable
        data={filteredData}
        columns={columns}
        loading={isPuantajLoading}
        autoResetPageIndex={false}
        pageResetKey={searchText.trim()}
        getRowId={(row) => String(row.IDSubePersonel)}
        columnVisibilityValue={columnVisibility}
        onColumnVisibilityValueChange={setColumnVisibility}
        selectableRows
        onSelectedRowsChange={({ selectedRows }) =>
          setSelectedRows(selectedRows)
        }
        emptyMessage={
          isPuantajError
            ? "Kayıtlar yüklenirken hata oluştu."
            : "Puantaj kaydı bulunamadı."
        }
      />

      <PuantajTopluGirisModal
        open={topluGirisOpen}
        onOpenChange={setTopluGirisOpen}
        personelList={puantajData}
        izinTipleri={izinTipleri ?? []}
        yil={selectParams.Yil}
        ay={selectParams.Ay}
        isSubmitting={isUpdating}
        onSubmit={handleTopluGirisSubmit}
      />

      <PuantajDrawer
        kayit={drawerKayit}
        onOpenChange={(open) => !open && setDrawerId(null)}
      />

      <ConfirmDialog
        open={!!silmeModu}
        onOpenChange={(open) => !open && setSilmeModu(null)}
        title="Puantaj kayıtları silinsin mi?"
        description={
          silmeModu?.type === "all"
            ? `${selectParams.Ay}/${selectParams.Yil} dönemine ait TÜM personelin puantaj kayıtları silinecek. Bu işlem geri alınamaz.`
            : silmeModu?.type === "selected"
              ? `Seçili ${silmeModu.ids.length} personelin ${selectParams.Ay}/${selectParams.Yil} dönemine ait puantaj kayıtları silinecek. Bu işlem geri alınamaz.`
              : ""
        }
        confirmLabel="Evet, Sil"
        variant="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};

export default PuantajListesi;
