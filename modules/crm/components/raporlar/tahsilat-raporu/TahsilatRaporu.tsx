"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChartColumn, CreditCard, HandCoins, Hourglass, Landmark, Percent, Search, Undo2 } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { ExportMenu } from "@/components/export/ExportMenu";
import type { ExportColumn } from "@/components/export/types";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BolumBaslik, StatKart } from "@/modules/bordro/components/dashboard/DashboardKart";
import { GrafikKart } from "@/modules/bordro/components/dashboard/PersonelDagilimGrafikleri";
import { DagilimBar, SeriBar } from "@/modules/bordro/components/dashboard/YoneticiGrafikleri";
import { raporAra, sayiKolonu, trMetinSort } from "@/modules/bordro/components/raporlar/rapor-utils";
import { useCrmRaporTahsilat } from "@/modules/crm/hooks/use-rapor";
import { kisaTl, tl } from "@/modules/crm/lib/dashboard";
import { ODEME_SEKLI_ETIKET, TAHSILAT_TIP } from "@/modules/crm/lib/finans";
import { YAS_ARALIGI, ayEtiketi, degisimMetni, donemMetni, oran, oranMetni } from "@/modules/crm/lib/rapor";
import { gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmTahsilatRow } from "@/modules/crm/types/finans";
import type { CrmRaporAlacakRow, CrmRaporYasAraligi } from "@/modules/crm/types/rapor";
import { RaporUst } from "../RaporUst";
import { useRaporDonemi } from "../RaporDonemSecici";

// Yaş kartlarının ikon rengi; rozet renkleriyle (YAS_ARALIGI) aynı sıra.
const YAS_RENK: Record<CrmRaporYasAraligi, string> = {
  1: "#64748B",
  2: "#D97706",
  3: "#EA580C",
  4: "#DC2626",
};

const telefon = (a: CrmRaporAlacakRow) => a.YetkiliKisiTel || a.CepTelefon || null;

function TabloBaslik({
  baslik,
  aciklama,
  aranan,
  setAranan,
  children,
}: {
  baslik: string;
  aciklama?: string;
  aranan: string;
  setAranan: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="sm:mr-auto">
        <BolumBaslik title={baslik} />
        {aciklama ? <p className="text-xs text-muted-foreground">{aciklama}</p> : null}
      </div>
      <div className="w-full sm:w-56">
        <Input
          startIcon={<Search className="size-4" />}
          placeholder="Ara..."
          value={aranan}
          onChange={(e) => setAranan(e.target.value)}
        />
      </div>
      {children}
    </div>
  );
}

/**
 * Tahsilat ve alacak raporu. Tahsilat kısmı seçilen döneme, alacak ve
 * yaşlandırma kısmı bugüne göredir (dönem seçimi alacakları değiştirmez).
 */
const TahsilatRaporu = () => {
  const router = useRouter();
  const donemi = useRaporDonemi();
  const { donem, hata } = donemi;
  const { data, isLoading, isFetching, isError, refetch } = useCrmRaporTahsilat(donem, !hata);
  const [yas, setYas] = useState<CrmRaporYasAraligi | null>(null);
  const [alacakAranan, setAlacakAranan] = useState("");
  const [tahsilatAranan, setTahsilatAranan] = useState("");

  const o = data?.Ozet;
  const tahsilOrani = o ? oran(o.DonemSatisTahsilEdilenTL, o.DonemSatisTL) : null;

  const aylik = useMemo(
    () =>
      (data?.Aylik ?? []).map((r) => ({
        Etiket: ayEtiketi(r),
        CiroTL: Number(r.CiroTL) || 0,
        NetTahsilatTL: Number(r.NetTahsilatTL) || 0,
      })),
    [data?.Aylik],
  );

  const alacaklar = useMemo(() => {
    const yasaGore = yas ? (data?.Alacaklar ?? []).filter((a) => a.Aralik === yas) : (data?.Alacaklar ?? []);
    return raporAra(yasaGore, alacakAranan, (a) => [a.SatisNo, a.KisiAdi, a.Konu]);
  }, [data?.Alacaklar, yas, alacakAranan]);

  const tahsilatlar = useMemo(
    () =>
      raporAra(data?.Tahsilatlar ?? [], tahsilatAranan, (t) => [t.SatisNo, t.KisiAdi, t.FaturaNo, t.Ad]),
    [data?.Tahsilatlar, tahsilatAranan],
  );

  /* ---------------- Alacak tablosu ---------------- */

  const alacakKolonlari = useMemo<ColumnDef<CrmRaporAlacakRow>[]>(
    () => [
      { accessorKey: "SatisNo", header: "Satış No", size: 110 },
      {
        accessorKey: "SatisTarihi",
        header: "Satış Tarihi",
        size: 110,
        cell: ({ row }) => gunFormat(row.original.SatisTarihi),
      },
      {
        id: "KisiAdi",
        header: "Müşteri",
        accessorFn: (a) => a.KisiAdi ?? "",
        sortingFn: trMetinSort,
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="font-medium">{row.original.KisiAdi ?? "-"}</div>
            <div className="text-xs text-muted-foreground">{telefon(row.original) ?? ""}</div>
          </div>
        ),
      },
      { accessorKey: "Konu", header: "Konu" },
      sayiKolonu("GenelToplamTL", "Tutar (TL)", { money: true, size: 120 }),
      sayiKolonu("TahsilEdilenTL", "Tahsil Edilen (TL)", { money: true, size: 140 }),
      sayiKolonu("KalanTL", "Kalan (TL)", { money: true, size: 120 }),
      {
        accessorKey: "GunSayisi",
        header: "Yaş",
        size: 120,
        cell: ({ row }) => (
          <Badge variant={YAS_ARALIGI[row.original.Aralik].variant}>{row.original.GunSayisi} gün</Badge>
        ),
      },
    ],
    [],
  );

  const alacakExport = useMemo<ExportColumn<CrmRaporAlacakRow>[]>(
    () => [
      { header: "Satış No", accessorKey: "SatisNo" },
      { header: "Satış Tarihi", accessorKey: (a) => gunFormat(a.SatisTarihi) },
      { header: "Müşteri", accessorKey: (a) => a.KisiAdi ?? "-" },
      { header: "Telefon", accessorKey: (a) => telefon(a) ?? "-" },
      { header: "E-posta", accessorKey: (a) => a.YetkiliKisiEPostaAdresi ?? "-" },
      { header: "Konu", accessorKey: "Konu" },
      { header: "Tutar (TL)", accessorKey: "GenelToplamTL", format: "money", total: true },
      { header: "Tahsil Edilen (TL)", accessorKey: "TahsilEdilenTL", format: "money", total: true },
      { header: "Kalan (TL)", accessorKey: "KalanTL", format: "money", total: true },
      { header: "Yaş (gün)", accessorKey: "GunSayisi", format: "number" },
      { header: "Yaş Aralığı", accessorKey: (a) => YAS_ARALIGI[a.Aralik].label },
    ],
    [],
  );

  /* ---------------- Tahsilat tablosu ---------------- */

  const tahsilatKolonlari = useMemo<ColumnDef<CrmTahsilatRow>[]>(
    () => [
      {
        accessorKey: "Tarih",
        header: "Tarih",
        size: 100,
        cell: ({ row }) => gunFormat(row.original.Tarih),
      },
      { id: "KisiAdi", header: "Müşteri", accessorFn: (t) => t.KisiAdi ?? "", sortingFn: trMetinSort },
      { accessorKey: "SatisNo", header: "Satış No", size: 110 },
      {
        id: "Tip",
        header: "Tip",
        size: 100,
        accessorFn: (t) => TAHSILAT_TIP[t.Tip].label,
        cell: ({ row }) => {
          const d = TAHSILAT_TIP[row.original.Tip];
          return <Badge variant={d.variant}>{d.label}</Badge>;
        },
      },
      { id: "OdemeSekli", header: "Ödeme Şekli", accessorFn: (t) => ODEME_SEKLI_ETIKET[t.OdemeSekli] },
      { id: "FaturaNo", header: "Fatura No", accessorFn: (t) => t.FaturaNo ?? "-" },
      sayiKolonu("TutarTL", "Tutar (TL)", { money: true, size: 120 }),
      { id: "Ad", header: "Kaydeden", accessorFn: (t) => t.Ad ?? "-" },
    ],
    [],
  );

  const tahsilatExport = useMemo<ExportColumn<CrmTahsilatRow>[]>(
    () => [
      { header: "Tarih", accessorKey: (t) => gunFormat(t.Tarih) },
      { header: "Müşteri", accessorKey: (t) => t.KisiAdi ?? "-" },
      { header: "Satış No", accessorKey: "SatisNo" },
      { header: "Tip", accessorKey: (t) => TAHSILAT_TIP[t.Tip].label },
      { header: "Ödeme Şekli", accessorKey: (t) => ODEME_SEKLI_ETIKET[t.OdemeSekli] },
      { header: "Fatura No", accessorKey: (t) => t.FaturaNo ?? "-" },
      // İadeler eksi; toplam net tahsilattır.
      { header: "Tutar (TL)", accessorKey: "TutarTL", format: "money", total: true },
      { header: "Kaydeden", accessorKey: (t) => t.Ad ?? "-" },
    ],
    [],
  );

  const yukleniyor = isLoading && !data;
  const seciliYas = yas ? YAS_ARALIGI[yas].label : null;

  return (
    <RaporUst baslik="Tahsilat ve Alacak Raporu" donemi={donemi} yenileniyor={isFetching && !yukleniyor}>
      {isError && !data ? (
        <p className="rounded-xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
          Rapor yüklenirken hata oluştu.
        </p>
      ) : (
        <>
          {/* ---------------- Dönem: tahsilat ---------------- */}
          <section className="space-y-3">
            <BolumBaslik title="Tahsilat" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              <StatKart
                layout="inline"
                icon={HandCoins}
                color="#059669"
                title="Net tahsilat"
                value={kisaTl(o?.NetTahsilatTL)}
                sub={o ? degisimMetni(o.NetTahsilatTL, o.OncekiNetTahsilatTL) : null}
                loading={yukleniyor}
              />
              <StatKart
                layout="inline"
                icon={CreditCard}
                color="#2563EB"
                title="Tahsilat"
                value={kisaTl(o?.TahsilatTL)}
                sub={o ? `${o.TahsilatSayisi} ödeme alındı` : null}
                loading={yukleniyor}
              />
              <StatKart
                layout="inline"
                icon={Undo2}
                color="#D97706"
                title="İade"
                value={kisaTl(o?.IadeTL)}
                sub="Müşteriye geri ödenen"
                loading={yukleniyor}
              />
              <StatKart
                layout="inline"
                icon={Percent}
                color="#052346"
                title="Dönem satışlarının tahsil oranı"
                value={oranMetni(tahsilOrani)}
                sub={
                  o
                    ? o.DonemSatisTL
                      ? `${kisaTl(o.DonemSatisTL)} satışın ${kisaTl(o.DonemSatisTahsilEdilenTL)} tahsil edildi`
                      : "Dönemde satış yok"
                    : null
                }
                loading={yukleniyor}
              />
            </div>

            {data ? (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
                <GrafikKart
                  title="Ciro ve tahsilat"
                  sub="Aylık, TL (tahsilat iadeler düşülmüş)"
                  icon={ChartColumn}
                  className="lg:col-span-2"
                >
                  <SeriBar
                    data={aylik}
                    bicim={tl}
                    yukseklik="h-72"
                    seriler={[
                      { key: "CiroTL", label: "Ciro" },
                      { key: "NetTahsilatTL", label: "Net tahsilat" },
                    ]}
                  />
                </GrafikKart>
                <GrafikKart title="Ödeme şekline göre" sub="Tahsilatlar, TL" icon={CreditCard}>
                  {data.OdemeSekilleri.length ? (
                    <DagilimBar
                      yatay
                      label="Tahsilat"
                      bicim={tl}
                      data={data.OdemeSekilleri.map((s) => ({
                        Etiket: ODEME_SEKLI_ETIKET[s.OdemeSekli],
                        Sayi: Number(s.TutarTL),
                      }))}
                    />
                  ) : (
                    <p className="py-10 text-center text-xs text-muted-foreground">Dönemde tahsilat yok.</p>
                  )}
                </GrafikKart>
              </div>
            ) : null}
          </section>

          {/* ---------------- Bugün: alacak ---------------- */}
          {data ? (
            <section className="space-y-3">
              <div>
                <BolumBaslik title="Alacaklar" />
                <p className="text-xs text-muted-foreground">
                  Bugün itibarıyla, dönem seçiminden bağımsız. Yaş satış tarihinden bugüne geçen gündür (satışlarda
                  vade tarihi yok).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-5">
                <StatKart
                  layout="inline"
                  icon={Landmark}
                  color="#7C3AED"
                  title="Toplam alacak"
                  value={kisaTl(o?.ToplamAlacakTL)}
                  sub={o ? `${o.AcikSatisSayisi} açık satış` : null}
                />
                {data.Yaslandirma.map((y) => {
                  const secili = yas === y.Aralik;
                  return (
                    <button
                      key={y.Aralik}
                      type="button"
                      aria-pressed={secili}
                      onClick={() => setYas(secili ? null : y.Aralik)}
                      className={cn(
                        "rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        secili && "ring-2 ring-primary",
                      )}
                    >
                      <StatKart
                        layout="inline"
                        icon={Hourglass}
                        color={YAS_RENK[y.Aralik]}
                        title={YAS_ARALIGI[y.Aralik].label}
                        value={kisaTl(y.KalanTL)}
                        sub={`${y.Sayi} satış`}
                        className="h-full hover:shadow-md"
                      />
                    </button>
                  );
                })}
              </div>

              <TabloBaslik
                baslik="Açık alacaklar"
                aciklama={
                  seciliYas
                    ? `${seciliYas} · karta tekrar tıklayınca hepsi görünür`
                    : "Yaş kartına tıklayarak süzebilirsiniz"
                }
                aranan={alacakAranan}
                setAranan={setAlacakAranan}
              >
                <ExportMenu
                  data={alacaklar}
                  exportColumns={alacakExport}
                  title="Açık Alacaklar"
                  subtitle={["Bugün itibarıyla", seciliYas].filter(Boolean).join(" · ")}
                  fileName="acik-alacaklar"
                />
              </TabloBaslik>
              <CustomDataTable
                data={alacaklar}
                columns={alacakKolonlari}
                getRowId={(a) => String(a.IDCrmSatis)}
                onRowClick={(a) => router.push(`/crm/satislar?satis=${a.IDCrmSatis}`)}
                pagination
                pageResetKey={`${yas}-${alacakAranan}`}
                emptyMessage={alacakAranan || yas ? "Seçime uygun alacak yok." : "Açık alacak yok."}
              />
            </section>
          ) : null}

          {/* ---------------- Dönem: tahsilat detayı ---------------- */}
          {data ? (
            <section className="space-y-3">
              <TabloBaslik
                baslik="Dönemdeki tahsilatlar"
                aciklama="İadeler eksi tutarla; toplam net tahsilattır"
                aranan={tahsilatAranan}
                setAranan={setTahsilatAranan}
              >
                <ExportMenu
                  data={tahsilatlar}
                  exportColumns={tahsilatExport}
                  title="Tahsilatlar"
                  subtitle={donemMetni(donem)}
                  fileName={`tahsilatlar-${donem.Baslangic}-${donem.Bitis}`}
                />
              </TabloBaslik>
              <CustomDataTable
                data={tahsilatlar}
                columns={tahsilatKolonlari}
                getRowId={(t) => String(t.IDCrmTahsilat)}
                onRowClick={(t) => router.push(`/crm/satislar?satis=${t.IDCrmSatis}`)}
                pagination
                pageResetKey={`${donem.Baslangic}-${donem.Bitis}-${tahsilatAranan}`}
                emptyMessage={tahsilatAranan ? "Aramaya uygun kayıt yok." : "Dönemde tahsilat yok."}
                onRetry={isError ? () => refetch() : undefined}
              />
            </section>
          ) : null}
        </>
      )}
    </RaporUst>
  );
};

export default TahsilatRaporu;
