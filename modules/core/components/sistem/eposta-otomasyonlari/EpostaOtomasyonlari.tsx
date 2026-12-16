"use client";

import { useState } from "react";
import { CalendarClock, Loader2, Pencil, Plus, RefreshCw, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { RowActions, type RowAction } from "@/components/customs/RowActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { EPOSTA_OLAYLARI } from "@/lib/eposta/olaylar";
import {
  useCalistirEpostaOtomasyon,
  useDeleteEpostaOtomasyon,
  useEpostaOtomasyonDeneme,
  useEpostaOtomasyonlari,
} from "@/modules/core/hooks/use-eposta";
import { YENILEME_SONUC_DURUM, gunFarkiMetni } from "@/modules/core/lib/eposta";
import type { EpostaOtomasyonRow, YenilemeTaramaSonucu } from "@/modules/core/types/eposta";
import { CRM_AKTIVITE_LIST_QUERY_KEY } from "@/modules/crm/hooks/use-kisiler";
import { gunFormat } from "@/modules/crm/lib/teklif";

import { EpostaOtomasyonDialog, type EpostaOtomasyonModu } from "./EpostaOtomasyonDialog";

const OLAY = EPOSTA_OLAYLARI.YENILEME_HATIRLATMA;

/**
 * E-posta otomasyonları (Sistem → sadece ADMIN). Şimdilik tek otomasyon:
 * abonelik yenileme hatırlatması. Kurallar hangi gün hangi şablonun
 * gideceğini belirler; zamanlayıcı her sabah /api/eposta-is'i çağırır.
 * Bu ekrandaki liste ve "Şimdi Gönder" oturumdaki şirket için çalışır.
 */
const EpostaOtomasyonlari = () => {
  const kurallar = useEpostaOtomasyonlari();
  const deneme = useEpostaOtomasyonDeneme();
  const calistir = useCalistirEpostaOtomasyon([CRM_AKTIVITE_LIST_QUERY_KEY]);
  const sil = useDeleteEpostaOtomasyon();

  const [mod, setMod] = useState<EpostaOtomasyonModu | null>(null);
  const [silinecek, setSilinecek] = useState<EpostaOtomasyonRow | null>(null);
  const [gonderOnay, setGonderOnay] = useState(false);
  // Son "Şimdi Gönder" sonucu; varsa liste yerine o gösterilir.
  const [calismaSonucu, setCalismaSonucu] = useState<YenilemeTaramaSonucu | null>(null);

  const liste = calismaSonucu ?? deneme.data;
  const gonderilecek = (deneme.data?.Satirlar ?? []).filter((s) => s.Durum === "gonderilecek").length;

  const simdiGonder = async () => {
    try {
      const sonuc = await calistir.mutateAsync();
      setCalismaSonucu(sonuc);
      setGonderOnay(false);
      if (sonuc.Hatali) toast.error(`${sonuc.Gonderilen} hatırlatma gönderildi, ${sonuc.Hatali} gönderilemedi.`);
      else toast.success(`${sonuc.Gonderilen} hatırlatma gönderildi.`);
    } catch (error) {
      toast.error((error as Error)?.message || "Hatırlatmalar gönderilemedi.");
    }
  };

  const silOnayla = async () => {
    if (!silinecek) return;
    try {
      await sil.mutateAsync(silinecek.IDEpostaOtomasyon);
      toast.success("Kural silindi.");
      setSilinecek(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Kural silinemedi.");
    }
  };

  const aksiyonlar: RowAction<EpostaOtomasyonRow>[] = [
    { label: "Düzenle", icon: Pencil, onClick: (k) => setMod({ tip: "duzenle", kural: k }) },
    { divider: true },
    { label: "Sil", icon: Trash2, variant: "danger", onClick: setSilinecek },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">E-posta Otomasyonları</h1>
        <p className="text-sm text-muted-foreground">
          Belirli günlerde kendiliğinden giden mailler. Zamanlayıcı her sabah çalışır; aynı hatırlatma bir müşteriye
          iki kez gitmez.
        </p>
      </div>

      {/* ---------------- Kurallar ---------------- */}
      <section className="space-y-2 rounded-lg border p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-semibold">
              <CalendarClock className="size-4 text-muted-foreground" /> {OLAY.ad}
            </h2>
            <p className="text-sm text-muted-foreground">
              Geçerli ve yenilenmemiş aboneliklerde, bitiş tarihine göre müşterinin e-postasına gider. Bir gün
              kaçarsa 7 gün içinde gönderilir; aynı gün birden fazla kural denk gelirse sadece bitişe en yakını gider.
            </p>
          </div>
          <Button
            size="sm"
            appearance="outline"
            className="shrink-0"
            onClick={() => setMod({ tip: "yeni", OlayKodu: "YENILEME_HATIRLATMA" })}
          >
            <Plus /> Yeni Kural
          </Button>
        </div>

        {kurallar.isLoading ? (
          <div className="flex justify-center py-6 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : kurallar.isError ? (
          <p className="py-4 text-center text-sm text-destructive">Kurallar getirilemedi.</p>
        ) : kurallar.data?.length ? (
          <ul className="divide-y rounded-md border">
            {kurallar.data.map((k) => (
              <li key={String(k.IDEpostaOtomasyon)} className="flex items-center gap-3 px-3 py-2.5">
                <button
                  type="button"
                  className="min-w-0 flex-1 text-left hover:underline"
                  onClick={() => setMod({ tip: "duzenle", kural: k })}
                >
                  <p className="truncate text-sm font-medium">{k.Ad}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {gunFarkiMetni(k.GunFarki)} · Şablon:{" "}
                    {k.IDEpostaSablon == null
                      ? "varsayılan"
                      : k.SablonAktif
                        ? k.SablonAdi
                        : `${k.SablonAdi} (pasif → varsayılan kullanılır)`}
                  </p>
                </button>
                <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                  {k.GonderimSayisi} gönderim
                  {k.SonGonderim ? ` · son ${formatDate(k.SonGonderim, "dd.MM.yyyy")}` : ""}
                </span>
                {!k.Aktif ? <Badge variant="gray">Pasif</Badge> : null}
                <RowActions row={k} actions={aksiyonlar} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            Kural yok; hatırlatma gönderilmez. &quot;Yeni Kural&quot; ile ekleyin.
          </p>
        )}
      </section>

      {/* ---------------- Bugün ---------------- */}
      <section className="space-y-2 rounded-lg border p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="font-semibold">{calismaSonucu ? "Son gönderim sonucu" : "Bugün gidecek hatırlatmalar"}</h2>
            <p className="text-sm text-muted-foreground">
              Seçili şirketin abonelikleri. Bu liste hiçbir şey göndermez; zamanlayıcıyı beklemeden göndermek için
              &quot;Şimdi Gönder&quot;.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              appearance="outline"
              disabled={deneme.isFetching}
              onClick={() => {
                setCalismaSonucu(null);
                deneme.refetch();
              }}
            >
              <RefreshCw className={deneme.isFetching ? "animate-spin" : undefined} /> Yenile
            </Button>
            <Button size="sm" disabled={!gonderilecek || !!calismaSonucu} onClick={() => setGonderOnay(true)}>
              <Send /> Şimdi Gönder{gonderilecek ? ` (${gonderilecek})` : ""}
            </Button>
          </div>
        </div>

        {deneme.isLoading ? (
          <div className="flex justify-center py-6 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : deneme.isError && !calismaSonucu ? (
          <p className="py-4 text-center text-sm text-destructive">
            {(deneme.error as Error)?.message || "Liste alınamadı."}
          </p>
        ) : liste?.Satirlar.length ? (
          <>
            <ul className="divide-y rounded-md border">
              {liste.Satirlar.map((s) => {
                const d = YENILEME_SONUC_DURUM[s.Durum];
                return (
                  <li key={String(s.IDCrmSatis)} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{s.KisiAdi ?? "-"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {s.SatisNo} · {s.Paket} · Bitiş {gunFormat(s.BitisTarihi)} · {s.Kural}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{s.Alici ?? "Kişi kaydında e-posta yok"}</p>
                      {s.Hata ? <p className="text-xs break-all text-destructive">{s.Hata}</p> : null}
                    </div>
                    <Badge variant={d.variant}>{d.label}</Badge>
                  </li>
                );
              })}
            </ul>
            {liste.Kalan ? (
              <p className="text-xs text-muted-foreground">
                {liste.Kalan} hatırlatma bir sonraki çalışmaya kaldı (tek seferde en fazla işlenen sayı aşıldı).
              </p>
            ) : null}
          </>
        ) : (
          <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
            Bugün gidecek hatırlatma yok.
          </p>
        )}
      </section>

      <EpostaOtomasyonDialog mod={mod} onOpenChange={(v) => !v && setMod(null)} />

      <ConfirmDialog
        open={gonderOnay}
        onOpenChange={setGonderOnay}
        title="Hatırlatmaları şimdi gönder"
        description={`${gonderilecek} müşteriye abonelik yenileme hatırlatması gönderilecek. Bu müşterilere bugün zamanlayıcıdan tekrar mail gitmez.`}
        confirmLabel="Gönder"
        variant="primary"
        isLoading={calistir.isPending}
        onConfirm={simdiGonder}
      />

      <ConfirmDialog
        open={!!silinecek}
        onOpenChange={(v) => !v && setSilinecek(null)}
        title="Kuralı sil"
        description={
          silinecek
            ? `"${silinecek.Ad}" kuralı silinecek; bu günde hatırlatma gitmez. Geçmiş gönderimlerin kaydı korunur.`
            : undefined
        }
        confirmLabel="Sil"
        variant="danger"
        isLoading={sil.isPending}
        onConfirm={silOnayla}
      />
    </div>
  );
};

export default EpostaOtomasyonlari;
