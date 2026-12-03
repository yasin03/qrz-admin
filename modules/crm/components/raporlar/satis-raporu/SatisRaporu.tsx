"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, ChartColumn, Repeat, Search, ShoppingCart, Trophy, Users, Wallet } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { ExportMenu } from "@/components/export/ExportMenu";
import type { ExportColumn } from "@/components/export/types";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { BolumBaslik, ListeKart, StatKart } from "@/modules/bordro/components/dashboard/DashboardKart";
import { GrafikKart } from "@/modules/bordro/components/dashboard/PersonelDagilimGrafikleri";
import { DagilimBar, SeriBar } from "@/modules/bordro/components/dashboard/YoneticiGrafikleri";
import { raporAra, sayiKolonu, trMetinSort } from "@/modules/bordro/components/raporlar/rapor-utils";
import { useCrmRaporSatis } from "@/modules/crm/hooks/use-rapor";
import { kisaTl, tl } from "@/modules/crm/lib/dashboard";
import { ayEtiketi, degisimMetni, donemMetni, oran, oranMetni } from "@/modules/crm/lib/rapor";
import { SATIS_DURUM, SATIS_TIPI_ETIKET } from "@/modules/crm/lib/satis";
import { gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmSatisRow } from "@/modules/crm/types/satis";
import { RaporUst } from "../RaporUst";
import { useRaporDonemi } from "../RaporDonemSecici";

const BOS_GRAFIK = (metin: string) => (
  <p className="py-10 text-center text-xs text-muted-foreground">{metin}</p>
);

/** Satış raporu: dönemde ne kadar, ne tür, kim sattı, kime satıldı. */
const SatisRaporu = () => {
  const router = useRouter();
  const donemi = useRaporDonemi();
  const { donem, hata } = donemi;
  const { data, isLoading, isFetching, isError, refetch } = useCrmRaporSatis(donem, !hata);
  const [aranan, setAranan] = useState("");

  const o = data?.Ozet;
  const yenilemeOrani = o ? oran(o.YenilenenAbonelikSayisi, o.BitenAbonelikSayisi) : null;

  const aylik = useMemo(
    () =>
      (data?.Aylik ?? []).map((r) => ({
        Etiket: ayEtiketi(r),
        TekSeferlikTL: Number(r.TekSeferlikTL) || 0,
        AylikAbonelikTL: Number(r.AylikAbonelikTL) || 0,
        YillikAbonelikTL: Number(r.YillikAbonelikTL) || 0,
      })),
    [data?.Aylik],
  );

  const satislar = useMemo(
    () =>
      raporAra(data?.Satislar ?? [], aranan, (s) => [s.SatisNo, s.KisiAdi, s.Konu, s.Ad]),
    [data?.Satislar, aranan],
  );

  const columns = useMemo<ColumnDef<CrmSatisRow>[]>(
    () => [
      { accessorKey: "SatisNo", header: "Satış No", size: 110 },
      {
        accessorKey: "SatisTarihi",
        header: "Tarih",
        size: 100,
        cell: ({ row }) => gunFormat(row.original.SatisTarihi),
      },
      {
        id: "KisiAdi",
        header: "Müşteri",
        accessorFn: (s) => s.KisiAdi ?? "",
        sortingFn: trMetinSort,
      },
      { accessorKey: "Konu", header: "Konu" },
      {
        id: "SatisTipi",
        header: "Tip",
        accessorFn: (s) => SATIS_TIPI_ETIKET[s.SatisTipi],
      },
      sayiKolonu("GenelToplamTL", "Tutar (TL)", { money: true, size: 130 }),
      {
        id: "Durum",
        header: "Durum",
        size: 100,
        accessorFn: (s) => SATIS_DURUM[s.Durum].label,
        cell: ({ row }) => {
          const d = SATIS_DURUM[row.original.Durum];
          return <Badge variant={d.variant}>{d.label}</Badge>;
        },
      },
      { id: "Ad", header: "Satışçı", accessorFn: (s) => s.Ad ?? "-" },
    ],
    [],
  );

  const exportColumns = useMemo<ExportColumn<CrmSatisRow>[]>(
    () => [
      { header: "Satış No", accessorKey: "SatisNo" },
      { header: "Tarih", accessorKey: (s) => gunFormat(s.SatisTarihi) },
      { header: "Müşteri", accessorKey: (s) => s.KisiAdi ?? "-" },
      { header: "Konu", accessorKey: "Konu" },
      { header: "Tip", accessorKey: (s) => SATIS_TIPI_ETIKET[s.SatisTipi] },
      // İptaller toplamı şişirmesin: iptal satırı 0 yazılır, tutarı ayrı kolonda.
      { header: "Tutar (TL)", accessorKey: (s) => (s.Durum === 0 ? s.GenelToplamTL : 0), format: "money", total: true },
      { header: "İptal Tutarı (TL)", accessorKey: (s) => (s.Durum === 1 ? s.GenelToplamTL : 0), format: "money", total: true },
      { header: "Durum", accessorKey: (s) => SATIS_DURUM[s.Durum].label },
      { header: "Satışçı", accessorKey: (s) => s.Ad ?? "-" },
    ],
    [],
  );

  const yukleniyor = isLoading && !data;

  return (
    <RaporUst baslik="Satış Raporu" donemi={donemi} yenileniyor={isFetching && !yukleniyor}>
      {isError && !data ? (
        <p className="rounded-xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Rapor yüklenirken hata oluştu.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <StatKart
              layout="inline"
              icon={Wallet}
              color="#2563EB"
              title="Ciro"
              value={kisaTl(o?.CiroTL)}
              sub={o ? degisimMetni(o.CiroTL, o.OncekiCiroTL) : null}
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={ShoppingCart}
              color="#059669"
              title="Satış"
              value={String(o?.SatisSayisi ?? 0)}
              sub={
                o
                  ? `${o.MusteriSayisi} müşteri · ort. ${kisaTl(o.SatisSayisi ? o.CiroTL / o.SatisSayisi : 0)}`
                  : null
              }
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={Ban}
              color="#DC2626"
              title="İptal"
              value={String(o?.IptalSayisi ?? 0)}
              sub={o ? `${tl(o.IptalTL)} iptal edildi` : null}
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={Repeat}
              color="#7C3AED"
              title="Abonelik yenileme"
              value={oranMetni(yenilemeOrani)}
              sub={
                o
                  ? o.BitenAbonelikSayisi
                    ? `${o.BitenAbonelikSayisi} biten, ${o.YenilenenAbonelikSayisi} yenilendi`
                    : "Dönemde biten abonelik yok"
                  : null
              }
              loading={yukleniyor}
            />
          </div>

          {data ? (
            <>
              <GrafikKart title="Aylık ciro" sub="Satış tipine göre, TL" icon={ChartColumn}>
                <SeriBar
                  data={aylik}
                  stacked
                  bicim={tl}
                  yukseklik="h-72"
                  seriler={[
                    { key: "TekSeferlikTL", label: SATIS_TIPI_ETIKET[1] },
                    { key: "AylikAbonelikTL", label: SATIS_TIPI_ETIKET[2] },
                    { key: "YillikAbonelikTL", label: SATIS_TIPI_ETIKET[3] },
                  ]}
                />
              </GrafikKart>

              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                <GrafikKart title="Satışçıya göre" sub="Ciro, TL" icon={Users}>
                  {data.Satiscilar.length
                    ? (
                      <DagilimBar
                        yatay
                        label="Ciro"
                        bicim={tl}
                        data={data.Satiscilar.map((s) => ({ Etiket: s.Ad ?? "-", Sayi: Number(s.CiroTL) }))}
                      />
                    )
                    : BOS_GRAFIK("Dönemde satış yok.")}
                </GrafikKart>
                <GrafikKart title="En çok satış yapılan müşteriler" sub="İlk 10, ciro TL" icon={Trophy}>
                  {data.Musteriler.length
                    ? (
                      <DagilimBar
                        yatay
                        label="Ciro"
                        bicim={tl}
                        data={data.Musteriler.map((m) => ({ Etiket: m.KisiAdi ?? "-", Sayi: Number(m.CiroTL) }))}
                      />
                    )
                    : BOS_GRAFIK("Dönemde satış yok.")}
                </GrafikKart>
              </div>

              {data.IptalNedenleri.length ? (
                <ListeKart
                  title="İptal nedenleri"
                  badge={String(o?.IptalSayisi ?? 0)}
                  items={data.IptalNedenleri.map((n) => ({
                    key: n.IptalNedeni,
                    title: n.IptalNedeni,
                    right: `${n.Sayi} satış`,
                  }))}
                />
              ) : null}

              <section className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="sm:mr-auto">
                    <BolumBaslik title="Satışlar" />
                  </div>
                  <div className="w-full sm:w-56">
                    <Input
                      startIcon={<Search className="size-4" />}
                      placeholder="Ara..."
                      value={aranan}
                      onChange={(e) => setAranan(e.target.value)}
                    />
                  </div>
                  <ExportMenu
                    data={satislar}
                    exportColumns={exportColumns}
                    title="Satış Raporu"
                    subtitle={donemMetni(donem)}
                    fileName={`satis-raporu-${donem.Baslangic}-${donem.Bitis}`}
                  />
                </div>
                <CustomDataTable
                  data={satislar}
                  columns={columns}
                  getRowId={(s) => String(s.IDCrmSatis)}
                  onRowClick={(s) => router.push(`/crm/satislar?satis=${s.IDCrmSatis}`)}
                  pagination
                  pageResetKey={`${donem.Baslangic}-${donem.Bitis}-${aranan}`}
                  emptyMessage={aranan ? "Aramaya uygun satış yok." : "Dönemde satış yok."}
                  onRetry={isError ? () => refetch() : undefined}
                />
              </section>
            </>
          ) : null}
        </>
      )}
    </RaporUst>
  );
};

export default SatisRaporu;
