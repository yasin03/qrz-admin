"use client";

import { useMemo, useState } from "react";
import { format, parse } from "date-fns";
import { Search } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { CustomColumnVisibility } from "@/components/customs/CustomColumnVisibility";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ExportMenu } from "@/components/export/ExportMenu";
import { ExportColumn } from "@/components/export/types";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { useCurrentContext } from "@/modules/core/hooks/use-context";
import { useBolumler } from "@/modules/core/hooks/use-kurumsal-data";
import { usePdksRapor } from "@/modules/bordro/hooks/use-rapor";
import { puantajListQuery } from "@/modules/bordro/hooks/use-puantaj";
import { subeVardiyaListQuery } from "@/modules/bordro/hooks/use-pdks";
import { parseHaftaTatilGunleri } from "@/modules/bordro/components/puantaj/puantaj-helpers";
import { pdksDetayliExcelIndir } from "@/modules/bordro/lib/pdks-rapor-excel";
import { normalize } from "@/lib/utils";
import {
  PdksRaporFilters,
  PdksRaporResponseType,
  PdksRaporSelectRequestType,
} from "@/modules/bordro/types/rapor";
import PdksRaporuFiltre, {
  ayAraligi,
  ISLEM_KONUM_DISI,
  ISLEM_OPTIONS,
} from "./PdksRaporuFiltre";

/** Varsayılan dönem oturumdaki yıl/ay; oturum henüz yüklenmediyse bugünün ayı */
function getDefaultFilters(
  yil?: string | null,
  ay?: string | null,
): PdksRaporFilters {
  const now = new Date();
  return {
    ...ayAraligi(yil || now.getFullYear(), ay || now.getMonth() + 1),
    IDBolum: "0",
    IDSubePersonel: "0",
    Islem: "",
  };
}

const toGosterimTarihi = (tarih: string) =>
  format(parse(tarih, "yyyy-MM-dd", new Date()), "dd.MM.yyyy");

const PdksRaporu = () => {
  const { data: context } = useCurrentContext();
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<PdksRaporFilters>(() =>
    getDefaultFilters(context?.Yil, context?.Ay),
  );

  // Oturum sonradan yüklenir ya da üstten dönem değiştirilirse rapor o aya geçer
  const oturumYil = context?.Yil;
  const oturumAy = context?.Ay;
  const oturumDonemi =
    oturumYil && oturumAy ? `${oturumYil}-${oturumAy}` : null;
  const [oncekiDonem, setOncekiDonem] = useState(oturumDonemi);
  if (oturumDonemi !== oncekiDonem) {
    setOncekiDonem(oturumDonemi);
    if (oturumYil && oturumAy) {
      setFilters((f) => ({ ...f, ...ayAraligi(oturumYil, oturumAy) }));
    }
  }
  const [searchText, setSearchText] = useState("");
  const [columnVisibility, setColumnVisibility] = useColumnVisibility(
    "pdks-raporu-kolonlar",
  );

  const IDSube = context?.IDSube;

  const { data: bolumlerData = [] } = useBolumler(Number(IDSube) || 0);
  const bolumler = useMemo(
    () =>
      bolumlerData.map((b) => ({
        IDBolum: String(b.IDBolum),
        BolumAdi: b.BolumAdi,
      })),
    [bolumlerData],
  );
  // Response'ta sadece IDBolum geliyor; tabloda bölüm adı gösteriliyor.
  const bolumAdlari = useMemo(
    () => new Map(bolumler.map((b) => [b.IDBolum, b.BolumAdi])),
    [bolumler],
  );
  const getBolumAdi = (row: PdksRaporResponseType) =>
    bolumAdlari.get(String(row.IDBolum)) ?? "-";

  const selectParams: PdksRaporSelectRequestType = useMemo(
    () => ({
      IDSube: IDSube ?? "",
      ...filters,
      // Konum dışı API'de bir işlem tipi değil, client'ta filtreleniyor
      Islem: filters.Islem === ISLEM_KONUM_DISI ? "" : filters.Islem,
    }),
    [IDSube, filters],
  );

  const {
    data: raporData = [],
    isLoading,
    isError,
    refetch,
  } = usePdksRapor(selectParams);

  const filteredData = useMemo(() => {
    const search = normalize(searchText.trim());
    const kayitlar =
      filters.Islem === ISLEM_KONUM_DISI
        ? raporData.filter((kayit) => kayit.KonumDisi === true)
        : raporData;
    if (!search) return kayitlar;

    return kayitlar.filter((kayit) =>
      [kayit.AdSoyad, kayit.Tarih, getBolumAdi(kayit)].some(
        (value) => value && normalize(String(value)).includes(search),
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [raporData, searchText, bolumAdlari, filters.Islem]);

  const islemLabel = ISLEM_OPTIONS.find(
    (o) => o.value === filters.Islem,
  )?.label;
  const tarihAraligi = `${toGosterimTarihi(filters.Tarih1)} - ${toGosterimTarihi(filters.Tarih2)}`;

  const exportColumns: ExportColumn<PdksRaporResponseType>[] = [
    { header: "Ad Soyad", accessorKey: "AdSoyad" },
    { header: "Bölüm", accessorKey: getBolumAdi },
    { header: "Tarih", accessorKey: "Tarih" },
    { header: "Giriş", accessorKey: "Giris" },
    { header: "Çıkış", accessorKey: "Cikis" },
    { header: "Normal Süre", accessorKey: "NormalSure" },
    { header: "Mesai Süresi", accessorKey: "MesaiSure" },
    { header: "İzin Süresi", accessorKey: "IzinSure" },
    { header: "Toplam Süre", accessorKey: "ToplamSure" },
    {
      header: "Konum Dışı",
      accessorKey: (row) =>
        row.KonumDisi == null ? "-" : row.KonumDisi ? "Evet" : "Hayır",
    },
  ];

  const exportTitle = `PDKS Raporu${filters.Islem ? ` (${islemLabel})` : ""} - ${tarihAraligi}`;
  const exportFileName = `pdks-raporu-${filters.Tarih1}-${filters.Tarih2}`;

  // Filtre ay bazlı olduğu için dönem Tarih1'den okunur ("yyyy-MM-dd")
  const handleDetayliExcel = async () => {
    const yil = filters.Tarih1.slice(0, 4);
    const ay = filters.Tarih1.slice(5, 7);
    // Puantaj sadece bu aktarımda gerekiyor; sayfa açılışında çekilmez.
    // Aynı dönem puantaj ekranında açıldıysa cache'ten gelir.
    // Hafta tatili şubenin vardiya tanımından (ilk kayıt) gelir; puantaj
    // listesiyle aynı kural. Okunamazsa Pazar varsayılır.
    const [puantajKayitlari, vardiyaListesi] = await Promise.all([
      queryClient.fetchQuery(
        puantajListQuery({
          IDSube: IDSube ?? "0",
          IDBolum: filters.IDBolum || "0",
          Yil: yil,
          Ay: ay,
          Adi: "",
          TcKimlikNo: "",
        }),
      ),
      queryClient.fetchQuery(subeVardiyaListQuery()).catch(() => undefined),
    ]);

    await pdksDetayliExcelIndir({
      pdksKayitlari: filteredData,
      puantajKayitlari: puantajKayitlari ?? [],
      exportColumns,
      meta: { title: exportTitle, fileName: exportFileName },
      yil: Number(yil),
      ay: Number(ay),
      tatilGunleri: parseHaftaTatilGunleri(vardiyaListesi?.[0]?.HaftaTatilGunu),
    });
  };

  const columns: ColumnDef<PdksRaporResponseType>[] = [
    { accessorKey: "AdSoyad", header: "Ad Soyad" },
    {
      id: "bolum",
      header: "Bölüm",
      accessorFn: getBolumAdi,
    },
    { accessorKey: "Tarih", header: "Tarih" },
    {
      accessorKey: "Giris",
      header: "Giriş",
      cell: ({ row }) => row.original.Giris ?? "-",
    },
    {
      accessorKey: "Cikis",
      header: "Çıkış",
      cell: ({ row }) => row.original.Cikis ?? "-",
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
    <div className="min-w-0 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold sm:text-2xl">PDKS Raporu</h1>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-muted-foreground text-sm sm:mr-auto">
          {tarihAraligi}
          {filters.Islem && ` · ${islemLabel}`}
        </p>
        <div className="w-full sm:w-48 sm:shrink-0">
          <Input
            startIcon={<Search className="size-4" />}
            placeholder="Ara..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <PdksRaporuFiltre
            filters={filters}
            bolumler={bolumler}
            onChange={setFilters}
            onReset={() =>
              setFilters(getDefaultFilters(context?.Yil, context?.Ay))
            }
          />
          <ExportMenu
            // Arama uygulanmış, ekranda görünen kayıtlar aktarılır
            data={filteredData}
            exportColumns={exportColumns}
            title={exportTitle}
            fileName={exportFileName}
            ekAktarimlar={[
              { label: "Excel (Detaylı)", onClick: handleDetayliExcel },
            ]}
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
        getRowId={(row) => String(row.IDSubePersonelSaat)}
        columnVisibilityValue={columnVisibility}
        onColumnVisibilityValueChange={setColumnVisibility}
        loading={isLoading}
        pagination
        emptyMessage={
          isError
            ? "Rapor yüklenirken hata oluştu."
            : "Seçilen kriterlere uygun kayıt bulunamadı."
        }
        onRetry={isError ? () => refetch() : undefined}
      />
    </div>
  );
};

export default PdksRaporu;
