"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronRight,
  Folder,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { RowActions, type RowAction } from "@/components/customs/RowActions";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { VARSAYILAN_PROJE_RENGI } from "@/modules/crm/lib/gorev";
import type { CrmProjeRow } from "@/modules/crm/types/gorev";

/** "tumu" ya da IDCrmProje (string). */
export type ProjeSecimi = string;
export const TUM_PROJELER = "tumu";

type Props = {
  projeler: CrmProjeRow[];
  secili: ProjeSecimi;
  onSec: (secim: ProjeSecimi) => void;
  onYeni: () => void;
  onDuzenle: (p: CrmProjeRow) => void;
  onArsiv: (p: CrmProjeRow) => void;
  onSil: (p: CrmProjeRow) => void;
  loading?: boolean;
};

/**
 * Panelin daraltılmış olup olmadığı tarayıcıda hatırlanır (kullanıcı tercihi).
 * useSyncExternalStore ile okunur: sunucu ve hydration "açık" (false) çizer,
 * ardından tarayıcıdaki tercihe geçer. useState başlangıcında localStorage
 * okumak sunucu / istemci HTML'ini farklı yapıp hydration hatası veriyordu.
 */
const DARALT_ANAHTARI = "crm-gorev-proje-paneli-dar";
const darDinleyicileri = new Set<() => void>();

function darOku() {
  try {
    return window.localStorage.getItem(DARALT_ANAHTARI) === "1";
  } catch {
    return false;
  }
}

function darYaz(dar: boolean) {
  try {
    window.localStorage.setItem(DARALT_ANAHTARI, dar ? "1" : "0");
  } catch {
    // Gizli pencere vb.: tercih hatırlanmaz, panel yine çalışır.
  }
  darDinleyicileri.forEach((f) => f());
}

function darAbone(f: () => void) {
  darDinleyicileri.add(f);
  window.addEventListener("storage", f); // başka sekmede değişirse
  return () => {
    darDinleyicileri.delete(f);
    window.removeEventListener("storage", f);
  };
}

const darSunucu = () => false;

/**
 * Proje paneli. Masaüstünde solda liste (sidebar gibi daraltılabilir; dar
 * hâlde proje renkleri görünür), mobilde üstte seçim kutusu.
 * Sayaç: açık görev; gecikmiş varsa kırmızı rozet.
 */
export function ProjeListesi({ projeler, secili, onSec, onYeni, onDuzenle, onArsiv, onSil, loading }: Props) {
  const aktifler = projeler.filter((p) => p.Durum === 0);
  const arsiv = projeler.filter((p) => p.Durum === 1);
  // Seçili proje arşivdeyse arşiv bölümü açık başlasın.
  const [arsivAcik, setArsivAcik] = useState(() => arsiv.some((p) => String(p.IDCrmProje) === secili));
  const dar = useSyncExternalStore(darAbone, darOku, darSunucu);
  const darDegistir = darYaz;

  const toplamAcik = aktifler.reduce((t, p) => t + p.AcikGorevSayisi, 0);
  const toplamGecikmis = aktifler.reduce((t, p) => t + p.GecikmisGorevSayisi, 0);

  const aksiyonlar: RowAction<CrmProjeRow>[] = [
    { label: "Düzenle", icon: Pencil, onClick: onDuzenle },
    {
      label: (p: CrmProjeRow) => (p.Durum === 0 ? "Arşivle" : "Arşivden Çıkar"),
      icon: (p: CrmProjeRow) => (p.Durum === 0 ? Archive : ArchiveRestore),
      onClick: onArsiv,
    },
    { divider: true },
    // Görevi olan proje silinmez (SP de engeller); arşivlenir.
    { label: "Sil", icon: Trash2, variant: "danger", hidden: (p) => p.GorevSayisi > 0, onClick: onSil },
  ];

  const satir = (p: CrmProjeRow) => {
    const id = String(p.IDCrmProje);
    const aktif = secili === id;
    return (
      <li key={id} className="group/proje relative">
        <button
          type="button"
          onClick={() => onSec(id)}
          className={cn(
            "flex w-full items-center gap-2 rounded-md py-1.5 pr-9 pl-2 text-left text-sm transition-colors hover:bg-muted",
            aktif && "bg-primary/10 font-medium text-primary hover:bg-primary/15",
            p.Durum === 1 && !aktif && "text-muted-foreground",
          )}
        >
          <span
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: p.Renk || VARSAYILAN_PROJE_RENGI }}
          />
          <span className="min-w-0 flex-1 truncate">{p.ProjeAdi}</span>
          {p.GecikmisGorevSayisi > 0 && (
            <span
              className="rounded-full bg-red-100 px-1.5 text-[11px] font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-400"
              title={`${p.GecikmisGorevSayisi} gecikmiş görev`}
            >
              {p.GecikmisGorevSayisi}
            </span>
          )}
          <span className="text-xs text-muted-foreground tabular-nums">{p.AcikGorevSayisi || ""}</span>
        </button>
        <div className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-hover/proje:opacity-100 focus-within:opacity-100 max-lg:opacity-100">
          <RowActions row={p} actions={aksiyonlar} />
        </div>
      </li>
    );
  };

  return (
    <>
      {/* Mobil: seçim kutusu */}
      <div className="flex gap-2 lg:hidden">
        <Select value={secili} onValueChange={onSec}>
          <SelectTrigger className="flex-1">
            <SelectValue placeholder="Proje seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TUM_PROJELER}>Tüm görevler</SelectItem>
            {aktifler.map((p) => (
              <SelectItem key={String(p.IDCrmProje)} value={String(p.IDCrmProje)}>
                {p.ProjeAdi}
              </SelectItem>
            ))}
            {arsiv.map((p) => (
              <SelectItem key={String(p.IDCrmProje)} value={String(p.IDCrmProje)}>
                {p.ProjeAdi} (arşiv)
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="button" appearance="outline" size="icon" onClick={onYeni} aria-label="Yeni proje">
          <Plus className="size-4" />
        </Button>
      </div>

      {/* Masaüstü: daraltılmış şerit */}
      {dar && (
        <aside className="hidden w-12 shrink-0 flex-col items-center gap-1 rounded-lg border border-border bg-card py-2 lg:flex">
          <button
            type="button"
            onClick={() => darDegistir(false)}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Projeleri göster"
            aria-label="Projeleri göster"
          >
            <PanelLeftOpen className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onSec(TUM_PROJELER)}
            className={cn(
              "flex size-8 items-center justify-center rounded-md hover:bg-muted",
              secili === TUM_PROJELER && "bg-primary/10 text-primary",
            )}
            title="Tüm görevler"
            aria-label="Tüm görevler"
          >
            <Layers className="size-4" />
          </button>
          {[...aktifler, ...arsiv.filter((p) => String(p.IDCrmProje) === secili)].map((p) => {
            const aktif = String(p.IDCrmProje) === secili;
            return (
              <button
                key={String(p.IDCrmProje)}
                type="button"
                onClick={() => onSec(String(p.IDCrmProje))}
                className={cn(
                  "relative flex size-8 items-center justify-center rounded-md hover:bg-muted",
                  aktif && "bg-primary/10",
                )}
                title={`${p.ProjeAdi}${p.AcikGorevSayisi ? ` · ${p.AcikGorevSayisi} açık` : ""}${
                  p.GecikmisGorevSayisi ? ` · ${p.GecikmisGorevSayisi} gecikmiş` : ""
                }`}
                aria-label={p.ProjeAdi}
              >
                <span
                  className={cn("size-3 rounded-full", aktif && "ring-2 ring-primary ring-offset-2 ring-offset-card")}
                  style={{ backgroundColor: p.Renk || VARSAYILAN_PROJE_RENGI }}
                />
                {p.GecikmisGorevSayisi > 0 && (
                  <span className="absolute top-0.5 right-0.5 size-2 rounded-full bg-red-500" />
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={onYeni}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Yeni proje"
            aria-label="Yeni proje"
          >
            <Plus className="size-4" />
          </button>
        </aside>
      )}

      {/* Masaüstü: liste */}
      <aside
        className={cn(
          "hidden w-60 shrink-0 flex-col gap-1 rounded-lg border border-border bg-card p-2",
          !dar && "lg:flex",
        )}
      >
        <div className="flex items-center justify-between pt-0.5 pb-1 pl-2">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Projeler</p>
          <button
            type="button"
            onClick={() => darDegistir(true)}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            title="Projeleri gizle"
            aria-label="Projeleri gizle"
          >
            <PanelLeftClose className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => onSec(TUM_PROJELER)}
          className={cn(
            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted",
            secili === TUM_PROJELER && "bg-primary/10 font-medium text-primary hover:bg-primary/15",
          )}
        >
          <Layers className="size-4 shrink-0" />
          <span className="flex-1">Tüm görevler</span>
          {toplamGecikmis > 0 && (
            <span className="rounded-full bg-red-100 px-1.5 text-[11px] font-semibold text-red-700 dark:bg-red-900/30 dark:text-red-400">
              {toplamGecikmis}
            </span>
          )}
          <span className="pr-7 text-xs text-muted-foreground tabular-nums">{toplamAcik || ""}</span>
        </button>

        <ul className="flex flex-col gap-0.5">{aktifler.map(satir)}</ul>

        {!loading && aktifler.length === 0 && (
          <p className="px-2 py-3 text-xs text-muted-foreground">
            <Folder className="mb-1 size-4" />
            Henüz proje yok. Görev eklemek için önce bir proje açın.
          </p>
        )}

        <Button type="button" appearance="ghost" size="sm" className="justify-start" onClick={onYeni}>
          <Plus className="size-4" />
          Yeni proje
        </Button>

        {arsiv.length > 0 && (
          <div className="mt-1 border-t border-border pt-1">
            <button
              type="button"
              onClick={() => setArsivAcik((v) => !v)}
              className="flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-muted"
              aria-expanded={arsivAcik}
            >
              <ChevronRight className={cn("size-3.5 transition-transform", arsivAcik && "rotate-90")} />
              Arşiv ({arsiv.length})
            </button>
            {arsivAcik && <ul className="flex flex-col gap-0.5">{arsiv.map(satir)}</ul>}
          </div>
        )}
      </aside>
    </>
  );
}
