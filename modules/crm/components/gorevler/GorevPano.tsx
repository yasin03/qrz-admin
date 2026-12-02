"use client";

import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { RowActions, type RowAction } from "@/components/customs/RowActions";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { parseYerel } from "@/modules/core/lib/ajanda";
import {
  GOREV_DURUM,
  GOREV_DURUMLARI,
  GOREV_ONCELIK,
  VARSAYILAN_PROJE_RENGI,
  gorevSonTarihFormat,
  gorevSonTarihMetni,
} from "@/modules/crm/lib/gorev";
import type { CrmGorevDurum, CrmGorevRow } from "@/modules/crm/types/gorev";

import { GorevSayaclari } from "./GorevListesi";
import { SorumluAvatarlari } from "./SorumluAvatarlari";

/** Tamamlandı sütunu kalabalıklaşmasın: sadece son bu kadar günde tamamlananlar. */
const TAMAMLANAN_GUN = 30;

/** Daraltılabilen sütunlar: Tamamlandı ve İptal. İptal daraltılmış başlar. */
const DARALTILABILIR: CrmGorevDurum[] = [3, 4];

type Props = {
  gorevler: CrmGorevRow[];
  loading: boolean;
  aksiyonlar: RowAction<CrmGorevRow>[];
  onSec: (g: CrmGorevRow) => void;
  onDurum: (g: CrmGorevRow, durum: CrmGorevDurum) => void;
  /** Sürüklenebilir mi (oluşturan / sorumlu). */
  tasinabilir: (g: CrmGorevRow) => boolean;
  /** "Tüm görevler"de kartta proje adı görünür. */
  projeGoster: boolean;
};

/**
 * Durum sütunlarından oluşan pano. Kart başka sütuna sürüklenince durumu değişir
 * (tarayıcının kendi HTML5 sürükle-bırak'ı; sütun içinde sıralama yok).
 * Dokunmatik / klavye kullanıcıları durumu kart menüsünden değiştirir.
 */
export function GorevPano({ gorevler, loading, aksiyonlar, onSec, onDurum, tasinabilir, projeGoster }: Props) {
  const [suruklenen, setSuruklenen] = useState<CrmGorevRow | null>(null);
  const [hedef, setHedef] = useState<CrmGorevDurum | null>(null);
  const [dar, setDar] = useState<Set<CrmGorevDurum>>(() => new Set([4]));

  const darDegistir = (durum: CrmGorevDurum, daralt: boolean) =>
    setDar((onceki) => {
      const yeni = new Set(onceki);
      if (daralt) yeni.add(durum);
      else yeni.delete(durum);
      return yeni;
    });

  const sutunlar = useMemo(() => {
    const sinir = subDays(new Date(), TAMAMLANAN_GUN);
    const grup = new Map<CrmGorevDurum, CrmGorevRow[]>(GOREV_DURUMLARI.map((d) => [d, []]));
    for (const g of gorevler) {
      if (g.Durum === 3) {
        const t = parseYerel(g.TamamlanmaTarihi);
        if (t && t < sinir) continue;
      }
      grup.get(g.Durum)?.push(g);
    }
    return grup;
  }, [gorevler]);

  const birak = (durum: CrmGorevDurum) => {
    if (suruklenen && suruklenen.Durum !== durum) onDurum(suruklenen, durum);
    setSuruklenen(null);
    setHedef(null);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {GOREV_DURUMLARI.map((durum) => {
        const kartlar = sutunlar.get(durum) ?? [];
        const daraltilmis = dar.has(durum);
        const birakilabilir = suruklenen != null && suruklenen.Durum !== durum;

        if (daraltilmis) {
          return (
            <button
              key={durum}
              type="button"
              onClick={() => darDegistir(durum, false)}
              onDragOver={(e) => {
                if (!birakilabilir) return;
                e.preventDefault();
                setHedef(durum);
              }}
              onDragLeave={() => setHedef(null)}
              onDrop={(e) => {
                e.preventDefault();
                birak(durum);
              }}
              className={cn(
                "flex w-10 shrink-0 flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 py-3 text-xs text-muted-foreground transition-colors hover:bg-muted",
                hedef === durum && "border-primary bg-primary/10",
              )}
              title={`${GOREV_DURUM[durum].label} sütununu aç`}
            >
              <ChevronRight className="size-4" />
              <span className="[writing-mode:vertical-rl]">
                {GOREV_DURUM[durum].label} ({kartlar.length})
              </span>
            </button>
          );
        }

        return (
          <section
            key={durum}
            onDragOver={(e) => {
              if (!birakilabilir) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
              setHedef(durum);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setHedef(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              birak(durum);
            }}
            className={cn(
              "flex max-h-[calc(100svh-16rem)] min-h-40 w-72 shrink-0 flex-col rounded-lg border border-border bg-muted/40 transition-colors",
              hedef === durum && "border-primary bg-primary/5",
            )}
          >
            <header className="flex items-center gap-2 px-3 pt-3 pb-2">
              <Badge variant={GOREV_DURUM[durum].variant}>{GOREV_DURUM[durum].label}</Badge>
              <span className="text-xs text-muted-foreground tabular-nums">{kartlar.length}</span>
              {durum === 3 && (
                <span className="ml-auto text-[11px] text-muted-foreground">Son {TAMAMLANAN_GUN} gün</span>
              )}
              {DARALTILABILIR.includes(durum) && (
                <button
                  type="button"
                  onClick={() => darDegistir(durum, true)}
                  className={cn("rounded p-0.5 text-muted-foreground hover:bg-muted", durum !== 3 && "ml-auto")}
                  aria-label={`${GOREV_DURUM[durum].label} sütununu daralt`}
                  title="Daralt"
                >
                  <ChevronLeft className="size-4" />
                </button>
              )}
            </header>

            <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2">
              {kartlar.map((g) => (
                <GorevKarti
                  key={String(g.IDCrmGorev)}
                  g={g}
                  aksiyonlar={aksiyonlar}
                  onSec={onSec}
                  projeGoster={projeGoster}
                  tasinabilir={tasinabilir(g)}
                  suruklenen={suruklenen?.IDCrmGorev === g.IDCrmGorev}
                  onSurukleBasla={() => setSuruklenen(g)}
                  onSurukleBitir={() => {
                    setSuruklenen(null);
                    setHedef(null);
                  }}
                />
              ))}
              {!kartlar.length && (
                <p className="rounded-md border border-dashed border-border px-2 py-6 text-center text-xs text-muted-foreground">
                  {birakilabilir ? "Buraya bırakın" : "Görev yok"}
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

type KartProps = {
  g: CrmGorevRow;
  aksiyonlar: RowAction<CrmGorevRow>[];
  onSec: (g: CrmGorevRow) => void;
  projeGoster: boolean;
  tasinabilir: boolean;
  suruklenen: boolean;
  onSurukleBasla: () => void;
  onSurukleBitir: () => void;
};

function GorevKarti({
  g,
  aksiyonlar,
  onSec,
  projeGoster,
  tasinabilir,
  suruklenen,
  onSurukleBasla,
  onSurukleBitir,
}: KartProps) {
  const oncelik = GOREV_ONCELIK[g.Oncelik];
  const metin = gorevSonTarihMetni(g);

  return (
    <article
      draggable={tasinabilir}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", String(g.IDCrmGorev));
        onSurukleBasla();
      }}
      onDragEnd={onSurukleBitir}
      onClick={() => onSec(g)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) onSec(g);
      }}
      tabIndex={0}
      className={cn(
        "group cursor-pointer space-y-2 rounded-md border border-border bg-card p-2.5 shadow-xs transition hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        tasinabilir && "active:cursor-grabbing",
        suruklenen && "opacity-40",
      )}
    >
      <div className="flex items-start gap-1">
        <p className={cn("min-w-0 flex-1 text-sm font-medium", g.Durum >= 3 && "text-muted-foreground line-through")}>
          {g.Baslik}
        </p>
        {/* Menü tıklaması kartı açmasın. */}
        <div onClick={(e) => e.stopPropagation()} className="-mt-1 -mr-1">
          <RowActions row={g} actions={aksiyonlar} />
        </div>
      </div>

      {projeGoster && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: g.ProjeRenk || VARSAYILAN_PROJE_RENGI }} />
          {g.ProjeAdi}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={oncelik.variant}>{oncelik.label}</Badge>
        {g.SonTarih && (
          <span
            className={cn("text-xs", g.Gecikmis ? "font-medium text-destructive" : "text-muted-foreground")}
            title={gorevSonTarihFormat(g)}
          >
            {metin ?? gorevSonTarihFormat(g)}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2">
        <GorevSayaclari g={g} />
        <SorumluAvatarlari sorumlular={g.SorumluListesi} className="ml-auto" />
      </div>
    </article>
  );
}
