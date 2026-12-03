"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Loader2, Search } from "lucide-react";
import type { ColumnDef } from "@tanstack/react-table";

import { CustomDataTable } from "@/components/customs/CustomDataTable";
import { ExportMenu } from "@/components/export/ExportMenu";
import type { ExportColumn } from "@/components/export/types";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListeKart, StatKart } from "@/modules/bordro/components/dashboard/DashboardKart";
import { raporAra, sayiKolonu, trMetinSort } from "@/modules/bordro/components/raporlar/rapor-utils";
import { cn } from "@/lib/utils";
import { useCurrentContext } from "@/modules/core/hooks/use-context";
import { useRole } from "@/stores/auth-store";
import { useCrmRaporPaketBitis } from "@/modules/crm/hooks/use-rapor";
import { kisaTl } from "@/modules/crm/lib/dashboard";
import { ODEME_DURUM } from "@/modules/crm/lib/finans";
import {
  PAKET_ARALIKLARI,
  PAKET_GECMIS_SECENEKLERI,
  PAKET_GECMIS_VARSAYILAN,
  paketAraligi,
  paketGecmisGun,
  type PaketAralikKey,
  type PaketGecmisSecenek,
} from "@/modules/crm/lib/rapor";
import { SATIS_TIPI_ETIKET, yenilemeMetni } from "@/modules/crm/lib/satis";
import { gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmRaporPaketRow } from "@/modules/crm/types/rapor";

const TIP_SECENEKLERI = [
  { value: "tumu", label: "Tüm paketler" },
  { value: "2", label: SATIS_TIPI_ETIKET[2] },
  { value: "3", label: SATIS_TIPI_ETIKET[3] },
] as const;

type TipSecenek = (typeof TIP_SECENEKLERI)[number]["value"];

/** "tum": CRM verisi olan tüm şirketler (bayilerin müşterileri) — sadece admin. */
type Kapsam = "sirket" | "tum";

const TUM_SIRKETLER = "tumu";

// Şirkete göre özette "yakında biten" sınırı (dashboard'daki yenileme penceresiyle aynı).
const YAKIN_GUN = 30;

const telefon = (p: CrmRaporPaketRow) => p.YetkiliKisiTel || p.CepTelefon || null;

/**
 * Paket bitiş raporu: yenilenmemiş aboneliklerin bitişe kalan süresi.
 * Dönem almaz, bugünün durumu. Kartlar aralığa göre filtreler; satıra
 * tıklanınca satış açılır (yenileme oradan yapılır).
 */
const PaketBitisRaporu = () => {
  const router = useRouter();
  const { isAdmin } = useRole();
  const { data: context } = useCurrentContext();
  const [kapsam, setKapsam] = useState<Kapsam>("sirket");
  const [sirket, setSirket] = useState<string>(TUM_SIRKETLER);
  const [gecmis, setGecmis] = useState<PaketGecmisSecenek>(PAKET_GECMIS_VARSAYILAN);
  const [tip, setTip] = useState<TipSecenek>("tumu");
  const [aralik, setAralik] = useState<PaketAralikKey | null>(null);
  const [aranan, setAranan] = useState("");

  // Admin değilse "tum" hiç seçilemez; yine de istek admin olmadan gitmesin.
  const tumSirketler = isAdmin && kapsam === "tum";

  const { data = [], isLoading, isFetching, isError, refetch } = useCrmRaporPaketBitis({
    GecmisGun: paketGecmisGun(gecmis),
    TumSirketler: tumSirketler,
  });

  const sirketler = useMemo(() => {
    if (!tumSirketler) return [];
    const harita = new Map<string, string>();
    for (const p of data) harita.set(String(p.IDSirket), p.SirketAdi ?? `Şirket ${p.IDSirket}`);
    return [...harita.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "tr"));
  }, [data, tumSirketler]);

  // Seçili şirket listede yoksa (kapsam / geçmiş değişti) tümüne dön.
  const seciliSirket =
    tumSirketler && sirketler.some((x) => x.value === sirket) ? sirket : TUM_SIRKETLER;

  // Kartlar şirket ve tip filtresine uyar, aralık seçimine uymaz (seçim kartın kendisi).
  const tipeGore = useMemo(
    () =>
      data.filter(
        (p) =>
          (tip === "tumu" || String(p.SatisTipi) === tip) &&
          (seciliSirket === TUM_SIRKETLER || String(p.IDSirket) === seciliSirket),
      ),
    [data, tip, seciliSirket],
  );

  // Hangi bayide ne kadar paket bitiyor: 30 gün içinde bitecek + süresi dolmuş, çoktan aza.
  const sirketOzeti = useMemo(() => {
    if (!tumSirketler) return [];
    const harita = new Map<string, { ad: string; yakin: number; dolmus: number; toplam: number }>();
    for (const p of data) {
      if (tip !== "tumu" && String(p.SatisTipi) !== tip) continue;
      const key = String(p.IDSirket);
      const k = harita.get(key) ?? { ad: p.SirketAdi ?? `Şirket ${p.IDSirket}`, yakin: 0, dolmus: 0, toplam: 0 };
      k.toplam += 1;
      if (p.KalanGun < 0) k.dolmus += 1;
      else if (p.KalanGun <= YAKIN_GUN) k.yakin += 1;
      harita.set(key, k);
    }
    return [...harita.entries()]
      .map(([key, v]) => ({ key, ...v }))
      .filter((x) => x.yakin + x.dolmus > 0)
      .sort((a, b) => b.dolmus + b.yakin - (a.dolmus + a.yakin) || a.ad.localeCompare(b.ad, "tr"));
  }, [data, tip, tumSirketler]);

  const ozet = useMemo(
    () =>
      PAKET_ARALIKLARI.map((a) => {
        const satirlar = tipeGore.filter((p) => paketAraligi(p.KalanGun).key === a.key);
        return {
          ...a,
          sayi: satirlar.length,
          tutar: satirlar.reduce((t, p) => t + Number(p.GenelToplamTL || 0), 0),
        };
      }),
    [tipeGore],
  );

  const liste = useMemo(() => {
    const araliktaki = aralik ? tipeGore.filter((p) => paketAraligi(p.KalanGun).key === aralik) : tipeGore;
    return raporAra(araliktaki, aranan, (p) => [p.KisiAdi, p.YetkiliKisi, p.Konu, p.SatisNo, p.Ad, p.SirketAdi]);
  }, [tipeGore, aralik, aranan]);

  const columns = useMemo<ColumnDef<CrmRaporPaketRow>[]>(
    () => [
      ...(tumSirketler
        ? [
            {
              id: "SirketAdi",
              header: "Şirket (bayi)",
              accessorFn: (p: CrmRaporPaketRow) => p.SirketAdi ?? "",
              sortingFn: trMetinSort,
            } satisfies ColumnDef<CrmRaporPaketRow>,
          ]
        : []),
      {
        id: "KisiAdi",
        header: "Müşteri",
        accessorFn: (p) => p.KisiAdi ?? "",
        sortingFn: trMetinSort,
        cell: ({ row }) => (
          <div className="min-w-0">
            <div className="font-medium">{row.original.KisiAdi ?? "-"}</div>
            {row.original.YetkiliKisi && row.original.YetkiliKisi !== row.original.KisiAdi ? (
              <div className="text-xs text-muted-foreground">{row.original.YetkiliKisi}</div>
            ) : null}
          </div>
        ),
      },
      {
        id: "Iletisim",
        header: "İletişim",
        accessorFn: (p) => telefon(p) ?? p.YetkiliKisiEPostaAdresi ?? "",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="min-w-0 text-xs">
            <div>{telefon(row.original) ?? "-"}</div>
            {row.original.YetkiliKisiEPostaAdresi ? (
              <div className="text-muted-foreground">{row.original.YetkiliKisiEPostaAdresi}</div>
            ) : null}
          </div>
        ),
      },
      {
        id: "Konu",
        header: "Paket",
        accessorFn: (p) => p.Konu,
        cell: ({ row }) => (
          <div className="min-w-0">
            <div>{row.original.Konu}</div>
            <div className="text-xs text-muted-foreground">
              {row.original.SatisNo} · {SATIS_TIPI_ETIKET[row.original.SatisTipi]}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "BitisTarihi",
        header: "Bitiş",
        size: 100,
        cell: ({ row }) => gunFormat(row.original.BitisTarihi),
      },
      {
        accessorKey: "KalanGun",
        header: "Kalan",
        size: 150,
        cell: ({ row }) => (
          <Badge variant={paketAraligi(row.original.KalanGun).variant}>
            {yenilemeMetni(row.original.KalanGun)}
          </Badge>
        ),
      },
      sayiKolonu("GenelToplamTL", "Tutar (TL)", { money: true, size: 120 }),
      {
        id: "OdemeDurumu",
        header: "Ödeme",
        size: 110,
        accessorFn: (p) => (p.OdemeDurumu == null ? "" : ODEME_DURUM[p.OdemeDurumu].label),
        cell: ({ row }) => {
          const d = row.original.OdemeDurumu;
          return d == null ? "-" : <Badge variant={ODEME_DURUM[d].variant}>{ODEME_DURUM[d].label}</Badge>;
        },
      },
      { id: "Ad", header: "Satışçı", accessorFn: (p) => p.Ad ?? "-" },
    ],
    [tumSirketler],
  );

  const exportColumns = useMemo<ExportColumn<CrmRaporPaketRow>[]>(
    () => [
      ...(tumSirketler
        ? [{ header: "Şirket (bayi)", accessorKey: (p: CrmRaporPaketRow) => p.SirketAdi ?? "-" }]
        : []),
      { header: "Müşteri", accessorKey: (p) => p.KisiAdi ?? "-" },
      { header: "Yetkili", accessorKey: (p) => p.YetkiliKisi ?? "-" },
      { header: "Telefon", accessorKey: (p) => telefon(p) ?? "-" },
      { header: "E-posta", accessorKey: (p) => p.YetkiliKisiEPostaAdresi ?? "-" },
      { header: "Paket", accessorKey: "Konu" },
      { header: "Satış No", accessorKey: "SatisNo" },
      { header: "Tip", accessorKey: (p) => SATIS_TIPI_ETIKET[p.SatisTipi] },
      { header: "Bitiş", accessorKey: (p) => gunFormat(p.BitisTarihi) },
      { header: "Kalan", accessorKey: (p) => yenilemeMetni(p.KalanGun) ?? "-" },
      { header: "Tutar (TL)", accessorKey: "GenelToplamTL", format: "money", total: true },
      { header: "Ödenmemiş (TL)", accessorKey: "KalanTL", format: "money", total: true },
      { header: "Satışçı", accessorKey: (p) => p.Ad ?? "-" },
    ],
    [tumSirketler],
  );

  const seciliEtiket = aralik ? PAKET_ARALIKLARI.find((a) => a.key === aralik)?.label : null;
  const seciliSirketAdi = sirketler.find((x) => x.value === seciliSirket)?.label;
  const altBaslik = [
    "Yenilenmemiş abonelikler, bugün itibarıyla",
    tumSirketler ? (seciliSirketAdi ?? "Tüm şirketler") : null,
    tip !== "tumu" ? SATIS_TIPI_ETIKET[Number(tip) as 2 | 3] : null,
    seciliEtiket,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <h1 className="mb-0 flex items-center gap-2 text-xl font-bold sm:text-2xl">
            Paket Bitiş Raporu
            {isFetching && !isLoading ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
          </h1>
          <p className="text-sm text-muted-foreground">{altBaslik}</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
          {isAdmin ? (
            <Select
              value={kapsam}
              onValueChange={(v) => {
                setKapsam(v as Kapsam);
                setSirket(TUM_SIRKETLER);
                setAralik(null);
              }}
            >
              <SelectTrigger className="w-full sm:w-44" aria-label="Kapsam">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sirket">Seçili şirket</SelectItem>
                <SelectItem value="tum">Tüm şirketler</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
          {tumSirketler ? (
            <Select value={seciliSirket} onValueChange={setSirket}>
              <SelectTrigger className="w-full sm:w-56" aria-label="Şirket">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TUM_SIRKETLER}>Tüm şirketler ({sirketler.length})</SelectItem>
                {sirketler.map((x) => (
                  <SelectItem key={x.value} value={x.value}>
                    {x.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          <Select value={tip} onValueChange={(v) => setTip(v as TipSecenek)}>
            <SelectTrigger className="w-full sm:w-40" aria-label="Paket tipi">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIP_SECENEKLERI.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={gecmis} onValueChange={(v) => setGecmis(v as PaketGecmisSecenek)}>
            <SelectTrigger className="w-full sm:w-52" aria-label="Süresi dolanlar">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAKET_GECMIS_SECENEKLERI.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {ozet.map((a) => {
          const secili = aralik === a.key;
          return (
            <button
              key={a.key}
              type="button"
              aria-pressed={secili}
              onClick={() => setAralik(secili ? null : a.key)}
              className={cn(
                "rounded-xl text-left outline-none transition-shadow focus-visible:ring-2 focus-visible:ring-ring",
                secili && "ring-2 ring-primary",
              )}
            >
              <StatKart
                layout="inline"
                icon={CalendarClock}
                color={a.renk}
                title={a.label}
                value={String(a.sayi)}
                sub={a.sayi ? `${kisaTl(a.tutar)} paket tutarı` : "Paket yok"}
                loading={isLoading}
                className="h-full hover:shadow-md"
              />
            </button>
          );
        })}
      </div>

      {tumSirketler && seciliSirket === TUM_SIRKETLER && !isLoading ? (
        <ListeKart
          title={`Şirkete göre: süresi dolan ve ${YAKIN_GUN} gün içinde bitecek paketler`}
          badge={sirketOzeti.length ? `${sirketOzeti.length} şirket` : null}
          bos={`Hiçbir şirkette süresi dolmuş ya da ${YAKIN_GUN} gün içinde bitecek paket yok.`}
          items={sirketOzeti.slice(0, 10).map((x) => ({
            key: x.key,
            title: x.ad,
            sub: `${x.toplam} yenilenmemiş paket`,
            right: [x.dolmus ? `${x.dolmus} dolmuş` : null, x.yakin ? `${x.yakin} yakında` : null]
              .filter(Boolean)
              .join(" · "),
          }))}
          footer={
            sirketOzeti.length > 10
              ? `+${sirketOzeti.length - 10} şirket daha · üstteki şirket seçiminden tek tek bakabilirsiniz`
              : null
          }
        />
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <p className="text-sm text-muted-foreground sm:mr-auto">
            {aralik ? "Seçili karta tekrar tıklayınca tüm paketler görünür." : "Bir karta tıklayarak listeyi süzebilirsiniz."}
          </p>
          <div className="w-full sm:w-56">
            <Input
              startIcon={<Search className="size-4" />}
              placeholder="Ara..."
              value={aranan}
              onChange={(e) => setAranan(e.target.value)}
            />
          </div>
          <ExportMenu
            data={liste}
            exportColumns={exportColumns}
            title="Paket Bitiş Raporu"
            subtitle={altBaslik}
            fileName={`paket-bitis-raporu${tumSirketler ? "-tum-sirketler" : ""}-${aralik ?? "tumu"}`}
          />
        </div>
        <CustomDataTable
          data={liste}
          columns={columns}
          getRowId={(p) => String(p.IDCrmSatis)}
          // Başka şirketin satışı seçili şirketin Satışlar sayfasında açılamaz; o satırlar tıklanmaz.
          onRowClick={(p) => {
            if (String(p.IDSirket) !== String(context?.IDSirket ?? "")) return;
            router.push(`/crm/satislar?satis=${p.IDCrmSatis}`);
          }}
          loading={isLoading}
          pagination
          pageResetKey={`${kapsam}-${seciliSirket}-${gecmis}-${tip}-${aralik}-${aranan}`}
          emptyMessage={
            isError
              ? "Rapor yüklenirken hata oluştu."
              : aranan || aralik || tip !== "tumu"
                ? "Seçime uygun paket yok."
                : "Yenilenmemiş abonelik yok."
          }
          onRetry={isError ? () => refetch() : undefined}
        />
      </section>
    </div>
  );
};

export default PaketBitisRaporu;
