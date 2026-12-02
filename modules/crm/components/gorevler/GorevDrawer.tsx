"use client";

import { useRef, useState, type ReactNode } from "react";
import { format } from "date-fns";
import { CalendarCheck, ChevronRight, History, ListTodo, Loader2, Paperclip, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { SideDrawer, useLastDefined } from "@/components/customs/SideDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { parseYerel } from "@/modules/core/lib/ajanda";
import {
  useCrmGorevDetay,
  useDeleteCrmGorevDosya,
  useDurumCrmGorev,
  useInsertCrmGorevDosya,
  useMaddelerCrmGorev,
} from "@/modules/crm/hooks/use-gorev";
import {
  GOREV_DURUM,
  GOREV_DURUM_SECENEKLERI,
  GOREV_ONCELIK,
  VARSAYILAN_PROJE_RENGI,
  gorevIzin,
  gorevSonTarihFormat,
  gorevSonTarihMetni,
} from "@/modules/crm/lib/gorev";
import type { CrmGorevDetay, CrmGorevDosyaRow, CrmGorevDurum, CrmGorevRow, DbId } from "@/modules/crm/types/gorev";
import { useUser } from "@/stores/auth-store";

import { GorevDosyalari } from "./GorevDosyalari";
import { GorevMaddeleri } from "./GorevMaddeleri";
import { GorevYorumlari } from "./GorevYorumlari";
import { MAX_GOREV_DOSYA_SAYISI, dosyalariOku } from "./gorev-dosya";
import { SorumluAvatarlari } from "./SorumluAvatarlari";

type Props = {
  IDCrmGorev: DbId | null;
  onOpenChange: (open: boolean) => void;
  onDuzenle: (g: CrmGorevRow) => void;
  onSil: (g: CrmGorevRow) => void;
};

function Bilgi({ label, children }: { label: string; children: ReactNode }) {
  if (children == null || children === "" || children === false) return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm wrap-break-word">{children}</dd>
    </div>
  );
}

const zaman = (v: string | null) => {
  const d = parseYerel(v);
  return d ? format(d, "dd.MM.yyyy HH:mm") : null;
};

/**
 * Açılır kart. Kapalıyken başlıkta özet görünür (kartı açmadan durum, tarih,
 * ilerleme okunur). `sag`: başlığın sağında, kartı açıp kapamayan aksiyon.
 */
function Kart({
  baslik,
  ozet,
  sag,
  acik,
  onAcikChange,
  children,
}: {
  baslik: string;
  ozet?: ReactNode;
  sag?: ReactNode;
  acik: boolean;
  onAcikChange: (acik: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2 pr-2">
        <button
          type="button"
          onClick={() => onAcikChange(!acik)}
          aria-expanded={acik}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2.5 text-left hover:bg-muted/50"
        >
          <ChevronRight
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", acik && "rotate-90")}
          />
          <span className="shrink-0 text-sm font-semibold">{baslik}</span>
          {ozet && (
            <span className="flex min-w-0 flex-1 items-center justify-end gap-1.5 truncate text-xs text-muted-foreground">
              {ozet}
            </span>
          )}
        </button>
        {sag}
      </div>
      {acik && <div className="space-y-4 border-t border-border px-3 py-3">{children}</div>}
    </section>
  );
}

/** Görev detayı: durum + başlık; altında Görev bilgileri, Alt maddeler, Yorumlar kartları. */
export function GorevDrawer({ IDCrmGorev, onOpenChange, onDuzenle, onSil }: Props) {
  const user = useUser();
  const benimID = user?.IDKullanici != null ? String(user.IDKullanici) : null;

  // Kapanış animasyonunda son açılan görev gösterilmeye devam eder.
  const seciliID = useLastDefined(IDCrmGorev);
  const { data: canli, isLoading, isError, refetch } = useCrmGorevDetay(seciliID);
  const son = useLastDefined(canli ?? null);
  // Başka göreve geçerken yeni veri gelene kadar eski görev görünmesin.
  const g = son && String(son.IDCrmGorev) === String(seciliID) ? son : null;

  if (!seciliID) return null;

  const izin = g ? gorevIzin(g, benimID) : { duzenle: false, sil: false };

  const footer = g && (izin.duzenle || izin.sil) && (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <div>
        {izin.sil && (
          <Button variant="danger" appearance="ghost" onClick={() => onSil(g)}>
            <Trash2 /> Sil
          </Button>
        )}
      </div>
      {izin.duzenle && (
        <Button onClick={() => onDuzenle(g)}>
          <Pencil /> Düzenle
        </Button>
      )}
    </div>
  );

  return (
    <SideDrawer
      open={IDCrmGorev != null}
      onOpenChange={onOpenChange}
      size="lg"
      title={g ? g.Baslik : "Görev"}
      badge={g && <Badge variant={GOREV_DURUM[g.Durum].variant}>{GOREV_DURUM[g.Durum].label}</Badge>}
      description={
        g && (
          <span className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: g.ProjeRenk || VARSAYILAN_PROJE_RENGI }} />
            {g.ProjeAdi}
          </span>
        )
      }
      icon={
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <ListTodo className="size-6" />
        </div>
      }
      bodyClassName="space-y-3"
      footer={footer}
    >
      {!g ? (
        isLoading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="py-6 text-center text-sm text-destructive">
            {isError ? "Görev getirilemedi. " : "Görev bulunamadı. "}
            <button type="button" className="underline" onClick={() => refetch()}>
              Tekrar dene
            </button>
          </div>
        )
      ) : (
        // key: başka görev açılınca kartlar varsayılana (yorumlar açık, diğerleri kapalı) döner.
        <GorevKartlari key={String(g.IDCrmGorev)} g={g} benimID={benimID} duzenlenebilir={izin.duzenle} />
      )}
    </SideDrawer>
  );
}

function GorevKartlari({
  g,
  benimID,
  duzenlenebilir,
}: {
  g: CrmGorevDetay;
  benimID: string | null;
  duzenlenebilir: boolean;
}) {
  const [bilgiAcik, setBilgiAcik] = useState(false);
  const [maddeAcik, setMaddeAcik] = useState(false);
  const [yorumAcik, setYorumAcik] = useState(true);
  const [gecmisGoster, setGecmisGoster] = useState(false);

  const durum = useDurumCrmGorev();
  const maddeler = useMaddelerCrmGorev();
  const dosyaEkle = useInsertCrmGorevDosya();
  const dosyaSil = useDeleteCrmGorevDosya();
  const [silinecekDosya, setSilinecekDosya] = useState<CrmGorevDosyaRow | null>(null);
  const [okunuyor, setOkunuyor] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const gorevDosyalari = g.Dosyalar.filter((d) => d.IDCrmGorevYorum == null);
  const sistemSayisi = g.Yorumlar.filter((y) => y.Tip === 2).length;
  const sonTarihMetni = gorevSonTarihMetni(g);

  const durumDegistir = async (d: CrmGorevDurum) => {
    if (d === g.Durum) return;
    try {
      await durum.mutateAsync({ IDCrmGorev: g.IDCrmGorev, Durum: d });
      toast.success(`Durum: ${GOREV_DURUM[d].label}`);
    } catch (error) {
      toast.error((error as Error)?.message || "Durum değiştirilemedi.");
    }
  };

  const maddeleriKaydet = async (yeni: CrmGorevRow["Maddeler"]) => {
    try {
      await maddeler.mutateAsync({ IDCrmGorev: g.IDCrmGorev, Maddeler: yeni });
    } catch (error) {
      toast.error((error as Error)?.message || "Maddeler kaydedilemedi.");
    }
  };

  const belgeEkle = async (files: File[]) => {
    if (!files.length) return;
    setOkunuyor(true);
    try {
      // Tek seferde en fazla 5; görevdeki mevcut sayı sınırı etkilemez.
      const okunan = await dosyalariOku(files, 0);
      if (!okunan.length) return;
      await dosyaEkle.mutateAsync({ IDCrmGorev: g.IDCrmGorev, Dosyalar: okunan });
      toast.success(okunan.length > 1 ? `${okunan.length} belge eklendi.` : "Belge eklendi.");
    } catch (error) {
      toast.error((error as Error)?.message || "Belge eklenemedi.");
    } finally {
      setOkunuyor(false);
    }
  };

  const belgeSil = async () => {
    if (!silinecekDosya) return;
    try {
      await dosyaSil.mutateAsync(silinecekDosya.IDCrmGorevDosya);
      setSilinecekDosya(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Belge silinemedi.");
    }
  };

  const oncelik = GOREV_ONCELIK[g.Oncelik];
  const maddeYuzde = g.MaddeSayisi ? Math.round((g.TamamlananMaddeSayisi / g.MaddeSayisi) * 100) : 0;

  return (
    <>
      {/* 1. Görev bilgileri */}
      <Kart
        baslik="Görev bilgileri"
        acik={bilgiAcik}
        onAcikChange={setBilgiAcik}
        ozet={
          <>
            <span>{oncelik.label}</span>
            {g.SonTarih && (
              <>
                <span aria-hidden>·</span>
                <span className={cn(g.Gecikmis && "font-medium text-destructive")}>
                  {gorevSonTarihFormat(g)}
                  {sonTarihMetni && ` (${sonTarihMetni})`}
                </span>
              </>
            )}
            {gorevDosyalari.length > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="flex items-center gap-0.5">
                  <Paperclip className="size-3" />
                  {gorevDosyalari.length}
                </span>
              </>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <span className="text-sm text-muted-foreground">Durum</span>
          <Select
            value={String(g.Durum)}
            onValueChange={(v) => durumDegistir(Number(v) as CrmGorevDurum)}
            disabled={!duzenlenebilir || durum.isPending}
          >
            <SelectTrigger className="w-full sm:w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {GOREV_DURUM_SECENEKLERI.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!duzenlenebilir && (
            <span className="text-xs text-muted-foreground">Sadece oluşturan ve sorumlular değiştirebilir.</span>
          )}
        </div>

        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <Bilgi label="Öncelik">
            <Badge variant={oncelik.variant}>{oncelik.label}</Badge>
          </Bilgi>
          <Bilgi label="Son Tarih">
            {g.SonTarih ? (
              <span className={cn(g.Gecikmis && "font-medium text-destructive")}>
                {gorevSonTarihFormat(g)}
                {sonTarihMetni && <span className="text-xs"> · {sonTarihMetni}</span>}
              </span>
            ) : (
              "-"
            )}
          </Bilgi>
          <Bilgi label="Sorumlular">
            <span className="flex items-center gap-2">
              <SorumluAvatarlari sorumlular={g.SorumluListesi} enFazla={5} />
              <span>{g.SorumluListesi.map((s) => s.Ad).join(", ")}</span>
            </span>
          </Bilgi>
          <Bilgi label="Oluşturan">
            {g.Ad ?? g.KullaniciAdi}
            <span className="text-xs text-muted-foreground"> · {zaman(g.OlusturmaTarihi)}</span>
          </Bilgi>
          {g.Durum === 3 && (
            <Bilgi label="Tamamlayan">
              {g.TamamlayanAd ?? "-"}
              <span className="text-xs text-muted-foreground"> · {zaman(g.TamamlanmaTarihi)}</span>
            </Bilgi>
          )}
          {g.AjandadaVar && (
            <Bilgi label="Takvim">
              <span className="flex items-center gap-1.5">
                <CalendarCheck className="size-4 text-primary" />
                Ajandada
              </span>
            </Bilgi>
          )}
        </dl>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Açıklama</p>
          {g.Aciklama ? (
            <p className="text-sm whitespace-pre-wrap wrap-break-word">{g.Aciklama}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Açıklama yok.</p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Belgeler{gorevDosyalari.length ? ` (${gorevDosyalari.length})` : ""}
            </p>
            {duzenlenebilir && (
              <>
                <Button
                  type="button"
                  size="sm"
                  appearance="ghost"
                  disabled={okunuyor || dosyaEkle.isPending}
                  onClick={() => inputRef.current?.click()}
                >
                  {okunuyor || dosyaEkle.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Paperclip className="size-4" />
                  )}
                  Belge ekle
                </Button>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []).slice(0, MAX_GOREV_DOSYA_SAYISI);
                    e.target.value = "";
                    void belgeEkle(files);
                  }}
                />
              </>
            )}
          </div>
          {gorevDosyalari.length ? (
            <GorevDosyalari
              dosyalar={gorevDosyalari}
              onSil={setSilinecekDosya}
              silinebilir={(d) =>
                benimID != null && (String(d.IDKullanici) === benimID || String(g.IDKullanici) === benimID)
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">Belge yok.</p>
          )}
        </div>
      </Kart>

      {/* 2. Alt maddeler */}
      <Kart
        baslik="Alt maddeler"
        acik={maddeAcik}
        onAcikChange={setMaddeAcik}
        ozet={
          g.MaddeSayisi ? (
            <>
              <span className="tabular-nums">
                {g.TamamlananMaddeSayisi}/{g.MaddeSayisi}
              </span>
              <span className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                <span
                  className={cn("block h-full rounded-full bg-primary", maddeYuzde === 100 && "bg-green-600")}
                  style={{ width: `${maddeYuzde}%` }}
                />
              </span>
            </>
          ) : (
            <span>Yok</span>
          )
        }
      >
        {g.Maddeler.length === 0 && !duzenlenebilir ? (
          <p className="text-sm text-muted-foreground">Alt madde yok.</p>
        ) : (
          <GorevMaddeleri
            maddeler={g.Maddeler}
            onChange={maddeleriKaydet}
            duzenlenebilir={duzenlenebilir}
            disabled={maddeler.isPending}
          />
        )}
      </Kart>

      {/* 3. Yorumlar (varsayılan açık) */}
      <Kart
        baslik={`Yorumlar${g.YorumSayisi ? ` (${g.YorumSayisi})` : ""}`}
        acik={yorumAcik}
        onAcikChange={setYorumAcik}
        sag={
          sistemSayisi > 0 &&
          yorumAcik && (
            <Button
              type="button"
              size="sm"
              appearance="ghost"
              onClick={() => setGecmisGoster((v) => !v)}
              aria-pressed={gecmisGoster}
              className={cn("text-xs", gecmisGoster && "text-primary")}
            >
              <History className="size-3.5" />
              {gecmisGoster ? "Sistem mesajlarını gizle" : `Sistem mesajları (${sistemSayisi})`}
            </Button>
          )
        }
      >
        <GorevYorumlari
          IDCrmGorev={g.IDCrmGorev}
          yorumlar={g.Yorumlar}
          dosyalar={g.Dosyalar}
          benimID={benimID}
          olusturanID={g.IDKullanici}
          gecmisGoster={gecmisGoster}
        />
      </Kart>

      <ConfirmDialog
        open={!!silinecekDosya}
        onOpenChange={(v) => !v && setSilinecekDosya(null)}
        title="Belgeyi sil"
        description={`"${silinecekDosya?.DosyaAdi ?? ""}" kalıcı olarak silinecek.`}
        confirmLabel="Sil"
        variant="danger"
        isLoading={dosyaSil.isPending}
        onConfirm={belgeSil}
      />
    </>
  );
}
