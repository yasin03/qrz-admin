"use client";

import {
  ChartColumn,
  FileText,
  HandCoins,
  Landmark,
  Repeat,
  Trophy,
  UserCheck,
  UserPlus,
  Wallet,
} from "lucide-react";

import {
  BolumBaslik,
  ListeKart,
  StatKart,
  TarihSaat,
} from "@/modules/bordro/components/dashboard/DashboardKart";
import { GrafikKart } from "@/modules/bordro/components/dashboard/PersonelDagilimGrafikleri";
import { DagilimBar, SeriBar } from "@/modules/bordro/components/dashboard/YoneticiGrafikleri";
import { useCrmDashboard } from "@/modules/crm/hooks/use-dashboard";
import {
  DASHBOARD_LISTE_LIMIT,
  aylikSeri,
  ciroDegisimi,
  fazlasi,
  kalanGunMetni,
  kisaTl,
  kazanmaOrani,
  tl,
  zamanMetni,
} from "@/modules/crm/lib/dashboard";
import { GOREV_ONCELIK } from "@/modules/crm/lib/gorev";
import { gorusmeAraciEtiket } from "@/modules/crm/lib/kisiler";
import { SATIS_TIPI_ETIKET } from "@/modules/crm/lib/satis";
import { TEKLIF_DURUM, gunFormat } from "@/modules/crm/lib/teklif";
import type { CrmDashboardOzet } from "@/modules/crm/types/dashboard";
import type { TeklifDurum } from "@/modules/crm/types/teklif";

// Grafikte gösterilen durumlar (Revize edildi hariç), akış sırasıyla.
const TEKLIF_DURUM_SIRASI: TeklifDurum[] = [0, 1, 2, 3, 4];

const kisiSekmesi = (tip: string) =>
  `/crm/kisiler?tab=${tip === "Musteri" ? "musteriler" : "kontaklar"}`;

const ilkN = <T,>(rows: T[]) => rows.slice(0, DASHBOARD_LISTE_LIMIT);

/* ------------------------------------------------------------------ */
/* KPI kartları                                                        */
/* ------------------------------------------------------------------ */

function KpiKartlari({ veri, loading }: { veri: CrmDashboardOzet | undefined; loading: boolean }) {
  const k = veri?.Kpi;
  const degisim = k ? ciroDegisimi(k) : null;
  const oran = k ? kazanmaOrani(k) : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatKart
          layout="inline"
          icon={Wallet}
          color="#2563EB"
          title="Bu ay ciro"
          value={kisaTl(k?.BuAyCiroTL)}
          sub={
            k
              ? `${k.BuAySatisSayisi} satış · ${
                  degisim == null
                    ? "geçen ay aynı dönemde satış yok"
                    : `geçen aya göre ${degisim >= 0 ? "+" : ""}%${degisim}`
                }`
              : null
          }
          href="/crm/satislar"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={HandCoins}
          color="#059669"
          title="Bu ay tahsilat"
          value={kisaTl(k?.BuAyTahsilatTL)}
          sub="İadeler düşülmüş net tutar"
          href="/crm/satislar?tab=finans&gorunum=tahsilatlar"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={Landmark}
          color="#D97706"
          title="Açık alacak"
          value={kisaTl(k?.ToplamAlacakTL)}
          sub={k ? `${k.OdenmemisSatisSayisi} satışta ödeme bekleniyor` : null}
          href="/crm/satislar?tab=finans&gorunum=alacaklar"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={Repeat}
          color="#7C3AED"
          title="Aylık tekrarlayan gelir"
          value={kisaTl(k?.AylikTekrarlayanGelirTL)}
          sub={k ? `${k.AktifAbonelikSayisi} aktif abonelik (yıllık / 12)` : null}
          href="/crm/satislar"
          loading={loading}
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatKart
          layout="inline"
          icon={FileText}
          color="#0891B2"
          title="Yanıt bekleyen teklifler"
          value={kisaTl(k?.AcikTeklifTL)}
          sub={k ? `${k.AcikTeklifSayisi} gönderildi · ${k.TaslakTeklifSayisi} taslak` : null}
          href="/crm/teklifler"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={Trophy}
          color="#052346"
          title="Teklif kazanma oranı"
          value={oran == null ? "-" : `%${oran}`}
          sub={
            k
              ? oran == null
                ? "Son 90 günde yanıtlanan teklif yok"
                : `Son 90 gün: ${k.Kabul90Sayisi} kabul, ${k.Red90Sayisi} red`
              : null
          }
          href="/crm/teklifler"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={UserPlus}
          color="#DB2777"
          title="Bu ay yeni kişi"
          value={String(k?.YeniKontakSayisi ?? 0)}
          sub="Kontak ve müşteri kayıtları"
          href="/crm/kisiler?tab=kontaklar"
          loading={loading}
        />
        <StatKart
          layout="inline"
          icon={UserCheck}
          color="#16A34A"
          title="Bu ay yeni müşteri"
          value={String(k?.YeniMusteriSayisi ?? 0)}
          sub="Müşteriye dönüşen kişiler"
          href="/crm/kisiler?tab=musteriler"
          loading={loading}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Grafikler                                                           */
/* ------------------------------------------------------------------ */

function Grafikler({ veri }: { veri: CrmDashboardOzet }) {
  const durumlar = TEKLIF_DURUM_SIRASI.map((d) => ({
    Etiket: TEKLIF_DURUM[d].label,
    Sayi: veri.TeklifDurumlari.find((r) => r.Durum === d)?.Sayi ?? 0,
  }));
  const teklifVar = durumlar.some((d) => d.Sayi > 0);

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <GrafikKart
        title="Ciro ve tahsilat"
        sub="Son 6 ay, TL"
        icon={ChartColumn}
        className="lg:col-span-2"
      >
        <SeriBar
          data={aylikSeri(veri.Aylik)}
          seriler={[
            { key: "CiroTL", label: "Ciro" },
            { key: "TahsilatTL", label: "Tahsilat" },
          ]}
          bicim={tl}
        />
      </GrafikKart>
      <GrafikKart title="Teklifler" sub="Son 90 gün, duruma göre" icon={FileText}>
        {teklifVar ? (
          <DagilimBar data={durumlar} yatay label="Teklif" />
        ) : (
          <p className="py-10 text-center text-xs text-muted-foreground">
            Son 90 günde teklif yok.
          </p>
        )}
      </GrafikKart>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aksiyon listeleri                                                   */
/* ------------------------------------------------------------------ */

function AksiyonListeleri({ veri }: { veri: CrmDashboardOzet }) {
  const gecikmisRandevu = veri.Randevular.filter((r) => r.Gecikmis).length;
  const gecikmisGorev = veri.Gorevler.filter((g) => g.Gecikmis).length;

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      <ListeKart
        title="Bugünkü randevular"
        badge={
          veri.Randevular.length
            ? gecikmisRandevu
              ? `${veri.Randevular.length} · ${gecikmisRandevu} gecikmiş`
              : String(veri.Randevular.length)
            : null
        }
        bos="Bugün için planlanmış randevu yok."
        items={ilkN(veri.Randevular).map((r) => ({
          key: String(r.IDCrmAktivite),
          title: r.KisiAdi ?? "-",
          sub: [gorusmeAraciEtiket(r.GorusmeAraci), r.Konu, r.Ad].filter(Boolean).join(" · "),
          right: r.Gecikmis ? `Gecikti · ${zamanMetni(r.Tarih)}` : zamanMetni(r.Tarih),
          href: kisiSekmesi(r.KisiTip),
        }))}
        footer={fazlasi(veri.Randevular.length)}
      />

      <ListeKart
        title="Görevlerim"
        badge={
          veri.Gorevler.length
            ? gecikmisGorev
              ? `${veri.Gorevler.length} · ${gecikmisGorev} gecikmiş`
              : String(veri.Gorevler.length)
            : null
        }
        bos="Gecikmiş ya da 3 gün içinde biten görevin yok."
        items={ilkN(veri.Gorevler).map((g) => ({
          key: String(g.IDCrmGorev),
          title: g.Baslik,
          sub: `${g.ProjeAdi} · ${GOREV_ONCELIK[g.Oncelik].label} öncelik`,
          right: g.Gecikmis
            ? `Gecikti · ${zamanMetni(g.SonTarih, g.SaatVar)}`
            : zamanMetni(g.SonTarih, g.SaatVar),
          href: `/crm/gorevler?gorev=${g.IDCrmGorev}`,
        }))}
        footer={fazlasi(veri.Gorevler.length)}
      />

      <ListeKart
        title="Süresi dolan teklifler"
        badge={veri.Teklifler.length ? String(veri.Teklifler.length) : null}
        bos="Süresi dolmak üzere olan teklif yok."
        items={ilkN(veri.Teklifler).map((t) => ({
          key: String(t.IDCrmTeklif),
          title: t.KisiAdi ?? "-",
          sub: `${t.TeklifNoTam} · ${tl(t.GenelToplamTL)}`,
          right: t.SuresiDoldu
            ? `Doldu · ${gunFormat(t.GecerlilikTarihi)}`
            : `Son gün ${gunFormat(t.GecerlilikTarihi)}`,
          href: `/crm/teklifler?teklif=${t.IDCrmTeklif}`,
        }))}
        footer={fazlasi(veri.Teklifler.length)}
      />

      <ListeKart
        title="Yenilemesi yaklaşan abonelikler"
        badge={veri.Yenilemeler.length ? String(veri.Yenilemeler.length) : null}
        bos="30 gün içinde biten abonelik yok."
        items={ilkN(veri.Yenilemeler).map((s) => ({
          key: String(s.IDCrmSatis),
          title: s.KisiAdi ?? "-",
          sub: `${s.SatisNo} · ${SATIS_TIPI_ETIKET[s.SatisTipi]} · ${tl(s.GenelToplamTL)}`,
          right: kalanGunMetni(s.YenilemeGunKalan, s.BitisTarihi),
          href: `/crm/satislar?satis=${s.IDCrmSatis}`,
        }))}
        footer={fazlasi(veri.Yenilemeler.length)}
      />

      <ListeKart
        title="En yüksek bakiyeli müşteriler"
        bos="Ödenmemiş bakiye yok."
        items={veri.Borclular.map((c) => ({
          key: String(c.IDCrmKisi),
          title: c.KisiAdi ?? "-",
          sub: `${c.AcikSatisSayisi} açık satış · son tahsilat ${gunFormat(c.SonTahsilatTarihi)}`,
          right: tl(c.BakiyeTL),
          href: "/crm/satislar?tab=finans&gorunum=bakiyeler",
        }))}
      />

      <ListeKart
        title="60 gündür görüşülmeyen müşteriler"
        badge={veri.Gorusulmeyenler.length ? String(veri.Gorusulmeyenler.length) : null}
        bos="Tüm müşterilerle son 60 günde görüşülmüş."
        items={ilkN(veri.Gorusulmeyenler).map((k) => ({
          key: String(k.IDCrmKisi),
          title: k.KisiAdi ?? "-",
          sub: k.SonGorusmeTarihi
            ? `Son görüşme ${gunFormat(k.SonGorusmeTarihi)}`
            : "Hiç görüşme kaydı yok",
          href: kisiSekmesi("Musteri"),
        }))}
        footer={fazlasi(veri.Gorusulmeyenler.length)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sayfa                                                               */
/* ------------------------------------------------------------------ */

/** CRM ana sayfası: "bugün ne yapmalıyım?" Tarih filtresi yok; dönem analizi Raporlar'da. */
const CrmDashboard = () => {
  const { data, isLoading, isError } = useCrmDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="mb-0 text-xl font-bold sm:text-2xl">CRM</h1>
        <TarihSaat />
      </div>

      {isError ? (
        <p className="rounded-xl border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          Dashboard verileri alınamadı. Sayfayı yenileyip tekrar deneyin.
        </p>
      ) : (
        <>
          <section className="space-y-3">
            <BolumBaslik title="Özet" />
            <KpiKartlari veri={data} loading={isLoading} />
          </section>

          {data ? (
            <>
              <section className="space-y-3">
                <BolumBaslik title="Yapılacaklar" />
                <AksiyonListeleri veri={data} />
              </section>

              <section className="space-y-3">
                <BolumBaslik title="Eğilim" />
                <Grafikler veri={data} />
              </section>
            </>
          ) : null}
        </>
      )}
    </div>
  );
};

export default CrmDashboard;
