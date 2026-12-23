"use client";

import { Eye, EyeOff, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";

import { addDays, format, parse } from "date-fns";
import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { CustomDateNavigator } from "@/components/customs/CustomDateNavigator";
import { RowActions } from "@/components/customs/RowActions";
import {
  useDeletePdks,
  usePdksList,
  useSubeVardiyaList,
  useTopluUpdatePdksSaat,
  useUpdatePdksSaat,
} from "@/modules/bordro/hooks/use-pdks";
import { formatSaat } from "@/lib/format";
import {
  PDKSSelectRequestType,
  PDKSSelectResponseType,
  PDKSUpdateInput,
  PdksYon,
} from "@/modules/bordro/types/pdks";
import { Input } from "@/components/ui/input";
import PdksDuzenleDialog from "./PdksDuzenleDialog";
import { useEffect, useMemo, useRef, useState } from "react";
import { normalize } from "@/lib/utils";
import PdksFiltre, { PdksFiltreValues } from "./PdksFiltre";
import PdksDetay from "./PdksDetay";
import SaatSecici from "./SaatSecici";
import HizliSaatInput from "./HizliSaatInput";
import { Switch } from "@/components/ui/switch";
import PuantajaAktar from "./PuantajaAktar";
import { ExportMenu } from "@/components/export/ExportMenu";
import { CustomColumnVisibility } from "@/components/customs/CustomColumnVisibility";
import { ExportColumn } from "@/components/export/types";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Props = {
  enabled: boolean;
};

const PdksListesi = ({ enabled }: Props) => {
  const [tarih, setTarih] = useState(() => format(new Date(), "yyyy-MM-dd"));
  // Şube/bölüm filtresi context yüklenince PdksFiltre'den gelir; o zamana kadar sorgu atılmaz
  const [bolumFiltre, setBolumFiltre] = useState<PdksFiltreValues | null>(null);
  const pdksFilters: PDKSSelectRequestType = {
    IDSube: bolumFiltre?.IDSube ?? "0",
    IDBolum: bolumFiltre?.IDBolum ?? "0",
    Tarih: tarih,
  };
  const {
    data: pdksData = [],
    isLoading: isPdksLoading,
    isError: isPdksError,
    refetch: refetchPdks,
  } = usePdksList(pdksFilters, enabled && bolumFiltre !== null);
  const [searchText, setSearchText] = useState("");
  const [openPuantajaAktar, setOpenPuantajaAktar] = useState(false);

  const filteredPdksData = useMemo(() => {
    const search = normalize(searchText.trim());
    const girisYok = bolumFiltre?.GirisYok ?? false;
    const cikisYok = bolumFiltre?.CikisYok ?? false;

    if (!search && !girisYok && !cikisYok) return pdksData;

    return pdksData.filter((kayit) => {
      // Eksik veri filtreleri birlikte seçilirse ikisi de eksik olanlar kalır
      if (girisYok && kayit.Giris?.trim()) return false;
      if (cikisYok && kayit.Cikis?.trim()) return false;
      if (!search) return true;

      return [kayit.AdSoyad, kayit.Tarih, kayit.Giris, kayit.Cikis].some(
        (value) => value && normalize(String(value)).includes(search),
      );
    });
  }, [pdksData, searchText, bolumFiltre?.GirisYok, bolumFiltre?.CikisYok]);
  const [columnVisibility, setColumnVisibility] =
    useColumnVisibility("pdks-kolonlar");

  // ---- Saat güncelleme --------------------------------------------------
  // Seçilen saat, Giriş/Çıkış hücresine tıklanınca o kayda; satırlar seçiliyse
  // kaydet butonuyla seçili kayıtların hepsine uygulanır.
  const [girisSaat, setGirisSaat] = useState("09:00");
  const [cikisSaat, setCikisSaat] = useState("18:00");

  // Şubenin vardiya saati tanımlıysa (ilk kayıt) varsayılan giriş/çıkış onlar
  // olur; sadece ilk yüklemede set ediliyor, kullanıcının seçimini ezmesin diye.
  const { data: vardiyaListesi } = useSubeVardiyaList();
  const vardiyaSaatiUygulandi = useRef(false);
  useEffect(() => {
    if (vardiyaSaatiUygulandi.current || !vardiyaListesi) return;
    vardiyaSaatiUygulandi.current = true;

    const ilkVardiya = vardiyaListesi[0];
    const baslama = formatSaat(ilkVardiya?.BaslamaSaati);
    const bitis = formatSaat(ilkVardiya?.BitisSaati);
    if (baslama) setGirisSaat(baslama);
    if (bitis) setCikisSaat(bitis);
  }, [vardiyaListesi]);
  const [selectedRows, setSelectedRows] = useState<PDKSSelectResponseType[]>(
    [],
  );
  const updateSaat = useUpdatePdksSaat();
  const topluUpdateSaat = useTopluUpdatePdksSaat();
  const pendingUpdate = updateSaat.isPending ? updateSaat.variables : undefined;
  const saatKaydediliyor = updateSaat.isPending || topluUpdateSaat.isPending;
  // Toplu kayıt sürerken spinner hücrelerde değil kaydet butonunda gösterilir
  const [topluKaydedilenYon, setTopluKaydedilenYon] = useState<PdksYon | null>(
    null,
  );

  const saatGuncelle = (payload: PDKSUpdateInput) => {
    updateSaat.mutate(payload, {
      onSuccess: () => {
        toast.success(
          `${payload.Yon} saati ${payload.Saat} olarak güncellendi`,
        );
      },
      onError: (err) => {
        toast.error("Saat güncellenemedi", {
          description: err.message || "Lütfen daha sonra tekrar deneyiniz.",
        });
      },
    });
  };

  // Hızlı giriş açıkken hücreye tıklayınca saat seçici yerine hücrenin içine
  // direkt saat yazılır (ör. 0815 + Enter). Yazılan hücre "id|yön" ile tutulur.
  const [hizliGiris, setHizliGiris] = useState(false);
  const [yazilanHucre, setYazilanHucre] = useState<string | null>(null);

  const handleHucreClick = (kayit: PDKSSelectResponseType, yon: PdksYon) => {
    saatGuncelle({
      IDSubePersonelSaat: String(kayit.IDSubePersonelSaat),
      Yon: yon,
      Saat: yon === "Giriş" ? girisSaat : cikisSaat,
    });
  };

  // Seçili kayıtlar tek tek (sınırlı eşzamanlı) güncellenir; böylece çıkışta her
  // satırın süresi SP'de hesaplanır. Bkz. useTopluUpdatePdksSaat.
  const handleTopluKaydet = (yon: PdksYon) => {
    if (!selectedRows.length || saatKaydediliyor) return;
    const saat = yon === "Giriş" ? girisSaat : cikisSaat;
    const yonKucuk = yon.toLocaleLowerCase("tr-TR");
    setTopluKaydedilenYon(yon);
    topluUpdateSaat.mutate(
      {
        IDler: selectedRows.map((r) => String(r.IDSubePersonelSaat)),
        Yon: yon,
        Saat: saat,
      },
      {
        onSuccess: ({ toplam, basarisiz }) => {
          const basarili = toplam - basarisiz.length;
          if (basarisiz.length === 0) {
            toast.success(
              `${toplam} kaydın ${yonKucuk} saati ${saat} olarak güncellendi`,
            );
          } else if (basarili === 0) {
            toast.error("Saatler güncellenemedi", {
              description: `${toplam} kaydın hiçbiri güncellenemedi. Lütfen tekrar deneyiniz.`,
            });
          } else {
            // Başarısız kayıtlar seçili kalır; tekrar kaydet'e basılarak denenebilir
            const basarisizSet = new Set(basarisiz);
            const adlar = selectedRows
              .filter((r) => basarisizSet.has(String(r.IDSubePersonelSaat)))
              .map((r) => r.AdSoyad)
              .slice(0, 3)
              .join(", ");
            toast.warning(
              `${basarili}/${toplam} kaydın ${yonKucuk} saati güncellendi`,
              {
                description: `${basarisiz.length} kayıt güncellenemedi: ${adlar}${basarisiz.length > 3 ? "…" : ""}`,
              },
            );
          }
        },
        onError: (err) => {
          toast.error("Saatler güncellenemedi", {
            description: err.message || "Lütfen daha sonra tekrar deneyiniz.",
          });
        },
        onSettled: () => setTopluKaydedilenYon(null),
      },
    );
  };

  const renderSaatHucresi = (
    kayit: PDKSSelectResponseType,
    yon: PdksYon,
    deger: string | null,
  ) => {
    const yeniSaat = yon === "Giriş" ? girisSaat : cikisSaat;
    const isPending =
      !topluKaydedilenYon &&
      pendingUpdate?.Yon === yon &&
      pendingUpdate.IDSubePersonelSaat === String(kayit.IDSubePersonelSaat);

    const hucreKey = `${kayit.IDSubePersonelSaat}|${yon}`;

    if (hizliGiris && yazilanHucre === hucreKey) {
      return (
        <HizliSaatInput
          baslangic={formatSaat(deger)}
          onCancel={() => setYazilanHucre(null)}
          onSubmit={(saat) => {
            setYazilanHucre(null);
            saatGuncelle({
              IDSubePersonelSaat: String(kayit.IDSubePersonelSaat),
              Yon: yon,
              Saat: saat,
            });
          }}
        />
      );
    }

    return (
      <button
        type="button"
        disabled={saatKaydediliyor}
        title={
          hizliGiris
            ? `${yon} saatini yaz`
            : `${yon} saatini ${yeniSaat} yap`
        }
        onClick={(event) => {
          // satıra tıklayınca açılan detay tetiklenmesin
          event.stopPropagation();
          if (hizliGiris) {
            setYazilanHucre(hucreKey);
            return;
          }
          handleHucreClick(kayit, yon);
        }}
        className="inline-flex min-w-14 items-center justify-center rounded-md border border-dashed border-transparent px-2 py-0.5 tabular-nums transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary disabled:cursor-wait"
      >
        {isPending ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : (
          (deger ?? "-")
        )}
      </button>
    );
  };

  // ---- Temizleme ----------------------------------------------------------
  // Satır menüsünden tek kayıt, başlık menüsünden seçili kayıtlar temizlenir.
  const deletePdks = useDeletePdks();
  // Seçili kayıt ID ile tutulur; liste tazelenince güncel veri görünür.
  const [duzenlenenId, setDuzenlenenId] = useState<string | null>(null);
  const duzenlenenKayit = useMemo(
    () =>
      duzenlenenId === null
        ? null
        : ((pdksData ?? []).find(
            (r) => String(r.IDSubePersonelSaat) === duzenlenenId,
          ) ?? null),
    [duzenlenenId, pdksData],
  );
  const [temizlenecekler, setTemizlenecekler] = useState<
    PDKSSelectResponseType[] | null
  >(null);
  const tarihGosterim = format(
    parse(tarih, "yyyy-MM-dd", new Date()),
    "dd.MM.yyyy",
  );

  const temizlemeAciklamasi = !temizlenecekler?.length
    ? ""
    : `${
        temizlenecekler.length === 1
          ? `"${temizlenecekler[0].AdSoyad}" personelinin`
          : `Seçili ${temizlenecekler.length} personelin`
      } ${tarihGosterim} tarihine ait tüm giriş çıkış verileri temizlenecektir. Devam etmek istiyor musunuz?`;

  const handleTemizleConfirm = () => {
    if (!temizlenecekler?.length) return;
    const adet = temizlenecekler.length;

    deletePdks.mutate(
      {
        IDSubePersonelSaat: temizlenecekler
          .map((r) => r.IDSubePersonelSaat)
          .join("-"),
      },
      {
        onSuccess: () => {
          toast.success(
            adet > 1
              ? `${adet} personelin giriş çıkış verileri temizlendi`
              : "Giriş çıkış verileri temizlendi",
          );
          setTemizlenecekler(null);
        },
        onError: (err) => {
          toast.error("Kayıtlar temizlenemedi", {
            description: err.message || "Lütfen daha sonra tekrar deneyiniz.",
          });
        },
      },
    );
  };

  // ---- Klavye kısayolları -------------------------------------------------
  // ←/→ gün değiştirir, G/Ç seçili satırlara giriş/çıkış saatini uygular.
  // Yazı alanında, açık popover/dialog/menüde veya sekme gizliyken çalışmaz.
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;

      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]',
        )
      )
        return;

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const yon = event.key === "ArrowLeft" ? -1 : 1;
        setTarih((t) =>
          format(
            addDays(parse(t, "yyyy-MM-dd", new Date()), yon),
            "yyyy-MM-dd",
          ),
        );
        return;
      }

      if (!selectedRows.length || saatKaydediliyor) return;
      const key = event.key.toLocaleLowerCase("tr-TR");
      if (key === "g") {
        event.preventDefault();
        handleTopluKaydet("Giriş");
      } else if (key === "ç" || key === "c") {
        event.preventDefault();
        handleTopluKaydet("Çıkış");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const exportColumns: ExportColumn<PDKSSelectResponseType>[] = [
    { header: "Ad Soyad", accessorKey: "AdSoyad" },
    { header: "Tarih", accessorKey: "Tarih" },
    { header: "Giriş", accessorKey: "Giris" },
    { header: "Çıkış", accessorKey: "Cikis" },
    { header: "NormalSure", accessorKey: "NormalSure" },
    { header: "MesaiSure", accessorKey: "MesaiSure" },
    { header: "IzinSure", accessorKey: "IzinSure" },
    { header: "ToplamSure", accessorKey: "ToplamSure" },
    {
      header: "Konum Dışı",
      accessorKey: (row) =>
        row.KonumDisi == null ? "-" : row.KonumDisi ? "Evet" : "Hayır",
    },
  ];

  const columns: ColumnDef<PDKSSelectResponseType>[] = [
    {
      id: "actions",
      size: 50,
      enableSorting: false,
      header: () => (
        <RowActions
          triggerLabel="Toplu işlemler"
          actions={[
            {
              label: selectedRows.length
                ? `Seçilileri Temizle (${selectedRows.length})`
                : "Seçilileri Temizle",
              icon: Trash2,
              variant: "danger",
              disabled: selectedRows.length === 0,
              onClick: () => setTemizlenecekler(selectedRows),
            },
          ]}
        />
      ),
      cell: ({ row, table }) => {
        // CustomDataTable expand state'ine meta üzerinden erişiliyor
        const meta = table.options.meta as
          | {
              expandedRows?: Record<string, boolean>;
              toggleRowExpanded?: (id: string) => void;
            }
          | undefined;
        const isExpanded = Boolean(meta?.expandedRows?.[row.id]);

        return (
          <RowActions
            row={row.original}
            actions={[
              {
                label: isExpanded ? "Detayı Gizle" : "Detay Göster",
                icon: isExpanded ? EyeOff : Eye,
                onClick: () => meta?.toggleRowExpanded?.(row.id),
              },
              {
                label: "Düzenle",
                icon: Pencil,
                onClick: (r) => setDuzenlenenId(String(r.IDSubePersonelSaat)),
              },
              { divider: true },
              {
                label: "Temizle",
                icon: Trash2,
                variant: "danger",
                onClick: (r) => setTemizlenecekler([r]),
              },
            ]}
          />
        );
      },
    },
    { accessorKey: "AdSoyad", header: "Ad Soyad" },
    { accessorKey: "Tarih", header: "Tarih" },
    {
      accessorKey: "Giris",
      header: "İlk Giriş",
      cell: ({ row }) =>
        renderSaatHucresi(row.original, "Giriş", row.original.Giris),
    },
    {
      accessorKey: "Cikis",
      header: "Son Çıkış",
      cell: ({ row }) =>
        renderSaatHucresi(row.original, "Çıkış", row.original.Cikis),
    },
    {
      accessorKey: "NormalSure",
      header: "Normal Süre",
      cell: ({ row }) => row.original.NormalSure ?? "-",
    },
    {
      accessorKey: "MesaiSure",
      header: "Mesai Süresi",
      cell: ({ row }) => row.original.MesaiSure ?? "-",
    },
    {
      accessorKey: "IzinSure",
      header: "İzin Süresi",
      cell: ({ row }) => row.original.IzinSure ?? "-",
    },
    {
      accessorKey: "ToplamSure",
      header: "Toplam Süre",
      cell: ({ row }) => row.original.ToplamSure ?? "-",
    },
    {
      accessorKey: "KonumDisi",
      header: "Konum Dışı",
      cell: ({ row }) => {
        const konumDisi = row.original.KonumDisi;
        if (konumDisi == null) return "-";
        return (
          <Badge variant={konumDisi ? "danger" : "success"}>
            {konumDisi ? "Evet" : "Hayır"}
          </Badge>
        );
      },
    },
  ];

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <div className="flex flex-wrap items-center gap-3 sm:mr-auto">
          {(["Giriş", "Çıkış"] as const).map((yon) => (
            <SaatSecici
              key={yon}
              yon={yon}
              value={yon === "Giriş" ? girisSaat : cikisSaat}
              onChange={yon === "Giriş" ? setGirisSaat : setCikisSaat}
              showSave={selectedRows.length > 0}
              onSave={() => handleTopluKaydet(yon)}
              saving={topluKaydedilenYon === yon}
              saveLabel={`${yon} saatini seçili ${selectedRows.length} kayda uygula (${yon === "Giriş" ? "G" : "Ç"})`}
            />
          ))}
          <label
            className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground"
            title="Açıkken hücreye tıklayıp saati yazın (ör. 0815) ve Enter'a basın"
          >
            <Switch
              size="sm"
              checked={hizliGiris}
              onCheckedChange={(checked) => {
                setHizliGiris(checked);
                setYazilanHucre(null);
              }}
            />
            Elle Giriş
          </label>
        </div>
        <div className="w-full sm:w-48 sm:shrink-0">
          <Input
            startIcon={<Search className="size-4" />}
            placeholder="Ara..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <CustomDateNavigator value={tarih} onChange={setTarih} />
          <Button variant="success" onClick={() => setOpenPuantajaAktar(true)}>
            Puantaja Aktar
          </Button>
          <PdksFiltre onApply={setBolumFiltre} />
          <ExportMenu
            // Arama ve filtreler uygulanmış, ekranda görünen kayıtlar aktarılır
            data={filteredPdksData}
            exportColumns={exportColumns}
            title={`PDKS Listesi - ${tarihGosterim}`}
            fileName={`pdks-listesi-${tarih}`}
            showImport
            onImport={(rows) => {
              // rows: Record<string, unknown>[] — Excel'den okunan ham satırlar
              // burada kendi doğrulama + toplu ekleme API çağrını yapabilirsin
              console.log("İçe aktarılan izin:", rows);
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
        data={filteredPdksData}
        columns={columns}
        getRowId={(row) => String(row.IDSubePersonelSaat)}
        // Kayıt güncellenip liste yenilenince sayfa korunur; arama veya
        // filtre değişince 1. sayfaya dönülür
        autoResetPageIndex={false}
        pageResetKey={[
          searchText.trim(),
          pdksFilters.IDSube,
          pdksFilters.IDBolum,
          pdksFilters.Tarih,
          bolumFiltre?.GirisYok ?? false,
          bolumFiltre?.CikisYok ?? false,
        ].join("|")}
        columnVisibilityValue={columnVisibility}
        onColumnVisibilityValueChange={setColumnVisibility}
        loading={isPdksLoading}
        pagination
        selectableRows
        onSelectedRowsChange={({ selectedRows }) =>
          setSelectedRows(selectedRows)
        }
        onRowClick={(row) => setDuzenlenenId(String(row.IDSubePersonelSaat))}
        expandable
        expandedRowContent={(row) => (
          <PdksDetay idSubePersonelSaat={row.original.IDSubePersonelSaat} />
        )}
        emptyMessage={
          isPdksError
            ? "Kayıtlar yüklenirken hata oluştu."
            : "Pdks kaydı bulunamadı."
        }
        onRetry={isPdksError ? () => refetchPdks() : undefined}
      />

      <ConfirmDialog
        open={!!temizlenecekler}
        onOpenChange={(open) => !open && setTemizlenecekler(null)}
        title="Giriş çıkış verilerini temizle"
        description={temizlemeAciklamasi}
        variant="danger"
        confirmLabel="Temizle"
        isLoading={deletePdks.isPending}
        onConfirm={handleTemizleConfirm}
      />

      <PdksDuzenleDialog
        open={duzenlenenKayit !== null}
        onOpenChange={(open) => !open && setDuzenlenenId(null)}
        kayit={duzenlenenKayit}
      />

      <PuantajaAktar
        open={openPuantajaAktar}
        onOpenChange={setOpenPuantajaAktar}
        tarih={tarih}
      />
    </div>
  );
};

export default PdksListesi;
