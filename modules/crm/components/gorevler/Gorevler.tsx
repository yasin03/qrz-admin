"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { addDays, endOfDay, startOfDay } from "date-fns";
import { Kanban, List, Plus, Search } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { CustomColumnVisibility } from "@/components/customs/CustomColumnVisibility";
import { ExportMenu } from "@/components/export/ExportMenu";
import type { ExportColumn } from "@/components/export/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useColumnVisibility } from "@/hooks/use-column-visibility";
import { normalize } from "@/lib/utils";
import { parseYerel } from "@/modules/core/lib/ajanda";
import {
  useCrmGorevler,
  useCrmProjeler,
  useDeleteCrmGorev,
  useDeleteCrmProje,
  useDurumCrmGorev,
  useDurumCrmProje,
} from "@/modules/crm/hooks/use-gorev";
import {
  GOREV_DURUM,
  GOREV_ONCELIK,
  gorevAcikMi,
  gorevIzin,
  gorevSonTarihFormat,
} from "@/modules/crm/lib/gorev";
import type { CrmGorevDurum, CrmGorevKapsam, CrmGorevRow, CrmProjeRow, DbId } from "@/modules/crm/types/gorev";
import { useUser } from "@/stores/auth-store";

import { gorevSatirAksiyonlari } from "./gorev-aksiyonlar";
import { GorevDrawer } from "./GorevDrawer";
import { BOS_GOREV_FILTRELERI, GorevFiltre, type GorevFiltreleri } from "./GorevFiltre";
import { GorevFormDialog, type GorevFormModu } from "./GorevFormDialog";
import { GorevListesi, useGorevKolonlari } from "./GorevListesi";
import { GorevPano } from "./GorevPano";
import { ProjeFormDialog } from "./ProjeFormDialog";
import { ProjeListesi, TUM_PROJELER } from "./ProjeListesi";

const GORUNUMLER = ["pano", "liste"] as const;
type Gorunum = (typeof GORUNUMLER)[number];

const KAPSAMLAR = ["bana", "olusturdugum", "tumu"] as const;
type Kapsam = (typeof KAPSAMLAR)[number];
const KAPSAM_KODU: Record<Kapsam, CrmGorevKapsam | null> = { bana: 1, olusturdugum: 2, tumu: null };

/**
 * Sayfa durumu adreste: ?proje=ID|tumu, ?gorunum=liste|pano,
 * ?kapsam=bana|olusturdugum|tumu, ?gorev=ID (açık drawer).
 * Bağlantı paylaşılınca aynı ekran açılır.
 */
function useAdresParametreleri() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const ayarla = useCallback(
    (degisiklik: Record<string, string | null>) => {
      const params = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(degisiklik)) {
        if (v == null) params.delete(k);
        else params.set(k, v);
      }
      const qs = params.toString();
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname],
  );

  const gorunumParam = searchParams.get("gorunum");
  const kapsamParam = searchParams.get("kapsam");

  return {
    proje: searchParams.get("proje") ?? TUM_PROJELER,
    gorunum: (GORUNUMLER.find((g) => g === gorunumParam) ?? "pano") as Gorunum,
    kapsam: (KAPSAMLAR.find((k) => k === kapsamParam) ?? "bana") as Kapsam,
    gorev: searchParams.get("gorev"),
    ayarla,
  };
}

const ARANAN_ALANLAR = ["Baslik", "Aciklama", "ProjeAdi", "Ad"] as const;

/** Son tarih hızlı filtresi (lib'deki gecikme kuralıyla aynı: saatsiz görev gün sonuna kadar geçerli). */
function sonTarihUygun(g: CrmGorevRow, f: GorevFiltreleri["SonTarih"]) {
  if (!f) return true;
  if (f === "tarihsiz") return !g.SonTarih;
  if (f === "gecikmis") return g.Gecikmis;
  const d = parseYerel(g.SonTarih);
  if (!d) return false;
  const bugun = startOfDay(new Date());
  if (f === "bugun") return d >= bugun && d <= endOfDay(bugun);
  return d >= bugun && d <= endOfDay(addDays(bugun, 6)); // hafta: bugün + 6 gün
}

/** Görevler sayfası: solda projeler, sağda seçili projenin görevleri (liste / pano). */
const GorevlerPage = () => {
  const user = useUser();
  const benimID = user?.IDKullanici != null ? String(user.IDKullanici) : null;
  const adres = useAdresParametreleri();
  const { ayarla } = adres;

  const projeler = useCrmProjeler();
  const projeListesi = useMemo(() => projeler.data ?? [], [projeler.data]);
  const seciliProje = projeListesi.find((p) => String(p.IDCrmProje) === adres.proje) ?? null;
  const tumProjeler = !seciliProje;

  // Adreste proje varsa proje listesi gelmeden sorgu atılmasın (önce "tümü" çekilmesin).
  const gorevler = useCrmGorevler(
    { IDCrmProje: seciliProje?.IDCrmProje ?? null, Kapsam: KAPSAM_KODU[adres.kapsam] },
    adres.proje === TUM_PROJELER || !projeler.isLoading,
  );
  const gorevListesi = useMemo(() => gorevler.data ?? [], [gorevler.data]);

  const [arama, setArama] = useState("");
  const [filters, setFilters] = useState<GorevFiltreleri>(BOS_GOREV_FILTRELERI);
  const [columnVisibility, setColumnVisibility] = useColumnVisibility("crm-gorev-kolonlar");
  const [formMod, setFormMod] = useState<GorevFormModu | null>(null);
  const [silinecek, setSilinecek] = useState<CrmGorevRow | null>(null);
  const [projeForm, setProjeForm] = useState<{ proje: CrmProjeRow | null } | null>(null);
  const [silinecekProje, setSilinecekProje] = useState<CrmProjeRow | null>(null);

  const durum = useDurumCrmGorev();
  const sil = useDeleteCrmGorev();
  const projeDurum = useDurumCrmProje();
  const projeSil = useDeleteCrmProje();

  const pano = adres.gorunum === "pano";

  const filtrelenmis = useMemo(() => {
    const q = normalize(arama.trim());
    return gorevListesi.filter((g) => {
      // Pano'da sütunlar zaten durum; durum filtresi ve kapalıları gizleme listeye özgü.
      if (!pano) {
        if (filters.Durum) {
          if (String(g.Durum) !== filters.Durum) return false;
        } else if (!filters.KapalilarDahil && !gorevAcikMi(g.Durum)) return false;
      }
      if (filters.Oncelik && String(g.Oncelik) !== filters.Oncelik) return false;
      if (filters.Sorumlu && !g.Sorumlular.some((id) => String(id) === filters.Sorumlu)) return false;
      if (!sonTarihUygun(g, filters.SonTarih)) return false;
      if (!q) return true;
      return ARANAN_ALANLAR.some((alan) => normalize(g[alan] ?? "").includes(q));
    });
  }, [gorevListesi, arama, filters, pano]);

  // Filtredeki sorumlu seçenekleri: listedeki görevlerin sorumluları.
  const sorumluSecenekleri = useMemo(() => {
    const harita = new Map<string, string>();
    for (const g of gorevListesi) for (const s of g.SorumluListesi) harita.set(String(s.IDKullanici), s.Ad ?? "");
    return [...harita]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "tr"));
  }, [gorevListesi]);

  const gorevSec = useCallback((g: CrmGorevRow) => ayarla({ gorev: String(g.IDCrmGorev) }), [ayarla]);

  const durumDegistir = useCallback(
    (g: CrmGorevRow, d: CrmGorevDurum) => {
      durum.mutate(
        { IDCrmGorev: g.IDCrmGorev, Durum: d },
        {
          onSuccess: () => toast.success(`"${g.Baslik}" → ${GOREV_DURUM[d].label}`),
          onError: (error) => toast.error(error.message || "Durum değiştirilemedi."),
        },
      );
    },
    [durum],
  );

  const aksiyonlar = useMemo(
    () =>
      gorevSatirAksiyonlari({
        benimID,
        onGoruntule: gorevSec,
        onDuzenle: (g) => setFormMod({ tip: "duzenle", gorev: g }),
        onDurum: durumDegistir,
        onSil: setSilinecek,
      }),
    [benimID, gorevSec, durumDegistir],
  );

  const columns = useGorevKolonlari(aksiyonlar, tumProjeler);

  const exportColumns = useMemo<ExportColumn<CrmGorevRow>[]>(
    () => [
      { header: "Görev", accessorKey: "Baslik" },
      { header: "Proje", accessorKey: "ProjeAdi" },
      { header: "Öncelik", accessorKey: (g) => GOREV_ONCELIK[g.Oncelik].label },
      { header: "Son Tarih", accessorKey: (g) => (g.SonTarih ? gorevSonTarihFormat(g) : "") },
      { header: "Durum", accessorKey: (g) => GOREV_DURUM[g.Durum].label },
      { header: "Sorumlular", accessorKey: (g) => g.SorumluListesi.map((s) => s.Ad).join(", ") },
      { header: "Alt Madde", accessorKey: (g) => (g.MaddeSayisi ? `${g.TamamlananMaddeSayisi}/${g.MaddeSayisi}` : "") },
      { header: "Oluşturan", accessorKey: "Ad" },
      { header: "Açıklama", accessorKey: "Aciklama" },
    ],
    [],
  );

  const gorevSil = async () => {
    if (!silinecek) return;
    try {
      await sil.mutateAsync(silinecek.IDCrmGorev);
      toast.success("Görev silindi.");
      if (adres.gorev === String(silinecek.IDCrmGorev)) adres.ayarla({ gorev: null });
      setSilinecek(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Görev silinemedi.");
    }
  };

  const projeArsiv = (p: CrmProjeRow) => {
    const yeni = p.Durum === 0 ? 1 : 0;
    projeDurum.mutate(
      { IDCrmProje: p.IDCrmProje, Durum: yeni },
      {
        onSuccess: () => toast.success(yeni === 1 ? "Proje arşivlendi." : "Proje arşivden çıkarıldı."),
        onError: (error) => toast.error(error.message || "Proje güncellenemedi."),
      },
    );
  };

  const projeyiSil = async () => {
    if (!silinecekProje) return;
    try {
      await projeSil.mutateAsync(silinecekProje.IDCrmProje);
      toast.success("Proje silindi.");
      if (adres.proje === String(silinecekProje.IDCrmProje)) adres.ayarla({ proje: null });
      setSilinecekProje(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Proje silinemedi.");
    }
  };

  const aktifProjeVar = projeListesi.some((p) => p.Durum === 0);
  const yeniGorevEngeli = !aktifProjeVar
    ? "Görev eklemek için önce bir proje açın."
    : seciliProje?.Durum === 1
      ? "Arşivlenmiş projeye görev eklenemez."
      : null;

  const emptyMessage = gorevler.isError
    ? "Görev listesi getirilemedi."
    : arama || filtrelenmis.length !== gorevListesi.length
      ? "Arama veya filtreye uygun görev bulunamadı."
      : adres.kapsam === "bana"
        ? "Size atanmış görev yok."
        : "Henüz görev yok.";

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold sm:text-2xl">Görevler</h1>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <ProjeListesi
          projeler={projeListesi}
          secili={seciliProje ? String(seciliProje.IDCrmProje) : TUM_PROJELER}
          onSec={(secim) => adres.ayarla({ proje: secim === TUM_PROJELER ? null : secim })}
          onYeni={() => setProjeForm({ proje: null })}
          onDuzenle={(p) => setProjeForm({ proje: p })}
          onArsiv={projeArsiv}
          onSil={setSilinecekProje}
          loading={projeler.isLoading}
        />

        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <Tabs value={adres.gorunum} onValueChange={(v) => adres.ayarla({ gorunum: v })}>
                <TabsList>
                  <TabsTrigger value="pano">
                    <Kanban className="size-4" /> Pano
                  </TabsTrigger>
                  <TabsTrigger value="liste">
                    <List className="size-4" /> Liste
                  </TabsTrigger>
                </TabsList>
              </Tabs>
              <Tabs value={adres.kapsam} onValueChange={(v) => adres.ayarla({ kapsam: v })}>
                <TabsList>
                  <TabsTrigger value="bana">Bana atananlar</TabsTrigger>
                  <TabsTrigger value="olusturdugum">Oluşturduklarım</TabsTrigger>
                  <TabsTrigger value="tumu">Tümü</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="w-full sm:w-56">
                <Input
                  startIcon={<Search className="size-4" />}
                  placeholder="Görev ara..."
                  value={arama}
                  onChange={(e) => setArama(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <GorevFiltre
                  filters={filters}
                  onChange={setFilters}
                  onReset={() => setFilters(BOS_GOREV_FILTRELERI)}
                  sorumlular={sorumluSecenekleri}
                  pano={pano}
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!!yeniGorevEngeli}
                  title={yeniGorevEngeli ?? undefined}
                  onClick={() => setFormMod({ tip: "yeni", IDCrmProje: seciliProje?.IDCrmProje ?? null })}
                >
                  <Plus className="size-4" />
                  Yeni Görev
                </Button>
                {!pano && (
                  <>
                    <ExportMenu
                      data={filtrelenmis}
                      exportColumns={exportColumns}
                      title={seciliProje ? `${seciliProje.ProjeAdi} Görevleri` : "Görev Listesi"}
                      fileName="gorev-listesi"
                    />
                    <div className="shrink-0">
                      <CustomColumnVisibility
                        columns={columns}
                        value={columnVisibility}
                        onChange={setColumnVisibility}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {seciliProje?.Aciklama && <p className="text-sm text-muted-foreground">{seciliProje.Aciklama}</p>}

          {pano ? (
            <GorevPano
              gorevler={filtrelenmis}
              loading={gorevler.isLoading}
              aksiyonlar={aksiyonlar}
              onSec={gorevSec}
              onDurum={durumDegistir}
              tasinabilir={(g) => gorevIzin(g, benimID).duzenle}
              projeGoster={tumProjeler}
            />
          ) : (
            <GorevListesi
              gorevler={filtrelenmis}
              loading={gorevler.isLoading}
              aksiyonlar={aksiyonlar}
              onSec={gorevSec}
              projeKolonu={tumProjeler}
              emptyMessage={emptyMessage}
              onRetry={gorevler.isError ? () => gorevler.refetch() : undefined}
              pageResetKey={`${adres.proje}|${adres.kapsam}|${arama}|${JSON.stringify(filters)}`}
              columnVisibility={columnVisibility}
              onColumnVisibilityChange={setColumnVisibility}
            />
          )}
        </div>
      </div>

      <GorevDrawer
        IDCrmGorev={adres.gorev}
        onOpenChange={(v) => !v && adres.ayarla({ gorev: null })}
        onDuzenle={(g) => setFormMod({ tip: "duzenle", gorev: g })}
        onSil={setSilinecek}
      />

      <GorevFormDialog
        open={!!formMod}
        onOpenChange={(v) => !v && setFormMod(null)}
        mod={formMod}
        projeler={projeListesi}
        onKaydedildi={(id: DbId) => adres.ayarla({ gorev: String(id) })}
      />

      <ProjeFormDialog
        open={!!projeForm}
        onOpenChange={(v) => !v && setProjeForm(null)}
        proje={projeForm?.proje}
        onKaydedildi={(id) => adres.ayarla({ proje: String(id) })}
      />

      <ConfirmDialog
        open={!!silinecek}
        onOpenChange={(v) => !v && setSilinecek(null)}
        title="Görevi sil"
        description={`"${silinecek?.Baslik ?? ""}" görevi; yorumları, belgeleri ve alt maddeleriyle birlikte kalıcı olarak silinecek.${
          silinecek?.AjandadaVar ? " Takvim kaydı da silinecek." : ""
        }`}
        confirmLabel="Sil"
        variant="danger"
        isLoading={sil.isPending}
        onConfirm={gorevSil}
      />

      <ConfirmDialog
        open={!!silinecekProje}
        onOpenChange={(v) => !v && setSilinecekProje(null)}
        title="Projeyi sil"
        description={`"${silinecekProje?.ProjeAdi ?? ""}" projesi kalıcı olarak silinecek.`}
        confirmLabel="Sil"
        variant="danger"
        isLoading={projeSil.isPending}
        onConfirm={projeyiSil}
      />
    </div>
  );
};

export default GorevlerPage;
