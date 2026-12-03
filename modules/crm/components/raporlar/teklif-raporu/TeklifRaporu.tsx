"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChartColumn, CircleCheck, FileText, MessageSquareX, Search, Timer, Trophy } from "lucide-react";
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
import { useCrmRaporTeklif } from "@/modules/crm/hooks/use-rapor";
import { kisaTl, tl } from "@/modules/crm/lib/dashboard";
import { ayEtiketi, degisimMetni, donemMetni, oran, oranMetni } from "@/modules/crm/lib/rapor";
import { gunFormat, teklifDurumGorunum } from "@/modules/crm/lib/teklif";
import type { TeklifRow } from "@/modules/crm/types/teklif";
import { RaporUst } from "../RaporUst";
import { useRaporDonemi } from "../RaporDonemSecici";

/** Teklif raporu: kaç teklif verildi, ne kadarı kazanıldı, neden kaybedildi, kim hazırladı. */
const TeklifRaporu = () => {
  const router = useRouter();
  const donemi = useRaporDonemi();
  const { donem, hata } = donemi;
  const { data, isLoading, isFetching, isError, refetch } = useCrmRaporTeklif(donem, !hata);
  const [aranan, setAranan] = useState("");

  const o = data?.Ozet;
  // Kazanma oranı sadece sonuçlanan tekliflerden: kabul / (kabul + red)
  const kazanma = o ? oran(o.KabulSayisi, o.KabulSayisi + o.RedSayisi) : null;
  const oncekiKazanma = o ? oran(o.OncekiKabulSayisi, o.OncekiKabulSayisi + o.OncekiRedSayisi) : null;

  const aylik = useMemo(
    () =>
      (data?.Aylik ?? []).map((r) => ({
        Etiket: ayEtiketi(r),
        Olusturulan: r.Olusturulan,
        Kabul: r.Kabul,
        Red: r.Red,
      })),
    [data?.Aylik],
  );

  const teklifler = useMemo(
    () => raporAra(data?.Teklifler ?? [], aranan, (t) => [t.TeklifNoTam, t.KisiAdi, t.Konu, t.Ad]),
    [data?.Teklifler, aranan],
  );

  const columns = useMemo<ColumnDef<TeklifRow>[]>(
    () => [
      { accessorKey: "TeklifNoTam", header: "Teklif No", size: 120 },
      {
        accessorKey: "TeklifTarihi",
        header: "Tarih",
        size: 100,
        cell: ({ row }) => gunFormat(row.original.TeklifTarihi),
      },
      { id: "KisiAdi", header: "Kişi", accessorFn: (t) => t.KisiAdi ?? "", sortingFn: trMetinSort },
      { accessorKey: "Konu", header: "Konu" },
      sayiKolonu("GenelToplamTL", "Tutar (TL)", { money: true, size: 130 }),
      {
        id: "Durum",
        header: "Durum",
        size: 120,
        accessorFn: (t) => teklifDurumGorunum(t).label,
        cell: ({ row }) => {
          const d = teklifDurumGorunum(row.original);
          return <Badge variant={d.variant}>{d.label}</Badge>;
        },
      },
      { id: "RedNedeni", header: "Red nedeni", accessorFn: (t) => t.RedNedeni ?? "-" },
      { id: "Ad", header: "Hazırlayan", accessorFn: (t) => t.Ad ?? "-" },
    ],
    [],
  );

  const exportColumns = useMemo<ExportColumn<TeklifRow>[]>(
    () => [
      { header: "Teklif No", accessorKey: "TeklifNoTam" },
      { header: "Tarih", accessorKey: (t) => gunFormat(t.TeklifTarihi) },
      { header: "Kişi", accessorKey: (t) => t.KisiAdi ?? "-" },
      { header: "Konu", accessorKey: "Konu" },
      { header: "Tutar (TL)", accessorKey: "GenelToplamTL", format: "money", total: true },
      { header: "Durum", accessorKey: (t) => teklifDurumGorunum(t).label },
      { header: "Red Nedeni", accessorKey: (t) => t.RedNedeni ?? "-" },
      { header: "Hazırlayan", accessorKey: (t) => t.Ad ?? "-" },
    ],
    [],
  );

  const yukleniyor = isLoading && !data;

  return (
    <RaporUst baslik="Teklif Raporu" donemi={donemi} yenileniyor={isFetching && !yukleniyor}>
      {isError && !data ? (
        <p className="rounded-xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Rapor yüklenirken hata oluştu.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
            <StatKart
              layout="inline"
              icon={FileText}
              color="#0891B2"
              title="Teklif"
              value={String(o?.Sayi ?? 0)}
              sub={o ? `${kisaTl(o.ToplamTL)} · ${degisimMetni(o.Sayi, o.OncekiSayi)}` : null}
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={Trophy}
              color="#052346"
              title="Kazanma oranı"
              value={oranMetni(kazanma)}
              sub={
                o
                  ? `${o.KabulSayisi} kabul, ${o.RedSayisi} red · önceki dönem ${oranMetni(oncekiKazanma)}`
                  : null
              }
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={CircleCheck}
              color="#059669"
              title="Kabul edilen"
              value={kisaTl(o?.KabulTL)}
              sub={o ? `${o.SatisaDonusenSayisi} teklif satışa dönüştü` : null}
              loading={yukleniyor}
            />
            <StatKart
              layout="inline"
              icon={Timer}
              color="#D97706"
              title="Ortalama yanıt süresi"
              value={o?.OrtalamaYanitGun == null ? "-" : `${Number(o.OrtalamaYanitGun).toLocaleString("tr-TR")} gün`}
              sub={o ? `${o.BekleyenSayisi} yanıt bekliyor · ${o.TaslakSayisi} taslak` : null}
              loading={yukleniyor}
            />
          </div>

          {data ? (
            <>
              <GrafikKart title="Aylık teklifler" sub="Oluşturulan ve sonuçlanan, adet" icon={ChartColumn}>
                <SeriBar
                  data={aylik}
                  yukseklik="h-72"
                  seriler={[
                    { key: "Olusturulan", label: "Oluşturulan" },
                    { key: "Kabul", label: "Kabul" },
                    { key: "Red", label: "Red" },
                  ]}
                />
              </GrafikKart>

              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                <ListeKart
                  title="Hazırlayana göre"
                  bos="Dönemde teklif yok."
                  items={data.Hazirlayanlar.map((h) => ({
                    key: String(h.IDKullanici),
                    title: h.Ad ?? "-",
                    sub: `${h.Sayi} teklif · ${h.KabulSayisi} kabul · ${h.RedSayisi} red · ${tl(h.KabulTL)}`,
                    right: `Kazanma ${oranMetni(oran(h.KabulSayisi, h.KabulSayisi + h.RedSayisi))}`,
                  }))}
                />
                <GrafikKart title="Red nedenleri" sub="Reddedilen teklif sayısı" icon={MessageSquareX}>
                  {data.RedNedenleri.length ? (
                    <DagilimBar
                      yatay
                      label="Teklif"
                      data={data.RedNedenleri.map((r) => ({ Etiket: r.RedNedeni, Sayi: r.Sayi }))}
                    />
                  ) : (
                    <p className="py-10 text-center text-xs text-muted-foreground">Dönemde reddedilen teklif yok.</p>
                  )}
                </GrafikKart>
              </div>

              <section className="space-y-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="sm:mr-auto">
                    <BolumBaslik title="Teklifler" />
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
                    data={teklifler}
                    exportColumns={exportColumns}
                    title="Teklif Raporu"
                    subtitle={donemMetni(donem)}
                    fileName={`teklif-raporu-${donem.Baslangic}-${donem.Bitis}`}
                  />
                </div>
                <CustomDataTable
                  data={teklifler}
                  columns={columns}
                  getRowId={(t) => String(t.IDCrmTeklif)}
                  onRowClick={(t) => router.push(`/crm/teklifler?teklif=${t.IDCrmTeklif}`)}
                  pagination
                  pageResetKey={`${donem.Baslangic}-${donem.Bitis}-${aranan}`}
                  emptyMessage={aranan ? "Aramaya uygun teklif yok." : "Dönemde teklif yok."}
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

export default TeklifRaporu;
