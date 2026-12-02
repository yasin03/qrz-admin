"use client";

import { useState } from "react";
import { Download, FileText, ImageOff, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useCrmGorevDosya } from "@/modules/crm/hooks/use-gorev";
import { gorevService } from "@/modules/crm/services/gorev.service";
import type { CrmGorevDosyaRow, DbId } from "@/modules/crm/types/gorev";

import { base64Indir, formatFileSize, resimMi } from "./gorev-dosya";

type Props = {
  dosyalar: CrmGorevDosyaRow[];
  /** Verilirse dosya kartında sil butonu çıkar (yetkiye göre çağıran karar verir). */
  onSil?: (d: CrmGorevDosyaRow) => void;
  silinebilir?: (d: CrmGorevDosyaRow) => boolean;
  className?: string;
};

/**
 * Kaydedilmiş belgeler: resimler küçük önizleme (tıklayınca büyür), diğerleri
 * kart (tıklayınca iner). İçerik sadece önizleme / indirme anında çekilir.
 */
export function GorevDosyalari({ dosyalar, onSil, silinebilir, className }: Props) {
  const [onizleme, setOnizleme] = useState<CrmGorevDosyaRow | null>(null);
  if (!dosyalar.length) return null;

  return (
    <>
      <div className={cn("flex flex-wrap gap-2", className)}>
        {dosyalar.map((d) =>
          resimMi(d.MimeTipi) ? (
            <ResimKucuk
              key={String(d.IDCrmGorevDosya)}
              dosya={d}
              onAc={() => setOnizleme(d)}
              onSil={onSil && silinebilir?.(d) ? () => onSil(d) : undefined}
            />
          ) : (
            <DosyaKarti
              key={String(d.IDCrmGorevDosya)}
              dosya={d}
              onSil={onSil && silinebilir?.(d) ? () => onSil(d) : undefined}
            />
          ),
        )}
      </div>
      <GorevDosyaOnizleme dosya={onizleme} onOpenChange={(v) => !v && setOnizleme(null)} />
    </>
  );
}

/**
 * İçeriği çekip data URL'e çevirir. Object URL yerine data URL: bırakma
 * (revoke) gerekmez, StrictMode'daki çift effect'te de bozulmaz.
 */
function useDosyaUrl(IDCrmGorevDosya: DbId | null, enabled = true) {
  const { data, isLoading, isError } = useCrmGorevDosya(IDCrmGorevDosya, enabled);
  const url = data?.Base64 ? `data:${data.MimeTipi};base64,${data.Base64}` : null;
  return { url, icerik: data, isLoading, isError };
}

function SilButonu({ onSil, ad }: { onSil: () => void; ad: string }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSil();
      }}
      className="absolute top-1 right-1 hidden size-6 items-center justify-center rounded-full bg-background/90 text-destructive shadow group-hover:flex focus-visible:flex"
      aria-label={`${ad} belgesini sil`}
      title="Sil"
    >
      <Trash2 className="size-3.5" />
    </button>
  );
}

function ResimKucuk({ dosya, onAc, onSil }: { dosya: CrmGorevDosyaRow; onAc: () => void; onSil?: () => void }) {
  const { url, isLoading, isError } = useDosyaUrl(dosya.IDCrmGorevDosya);
  return (
    <div className="group relative">
      <button
        type="button"
        onClick={onAc}
        className="flex size-24 items-center justify-center overflow-hidden rounded-md border border-border bg-muted"
        title={dosya.DosyaAdi}
      >
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- base64 önizleme
          <img src={url} alt={dosya.DosyaAdi} className="size-full object-cover" />
        ) : isLoading ? (
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <ImageOff className={cn("size-5 text-muted-foreground", isError && "text-destructive")} />
        )}
      </button>
      {onSil && <SilButonu onSil={onSil} ad={dosya.DosyaAdi} />}
    </div>
  );
}

function DosyaKarti({ dosya, onSil }: { dosya: CrmGorevDosyaRow; onSil?: () => void }) {
  const [iniyor, setIniyor] = useState(false);

  const indir = async () => {
    setIniyor(true);
    try {
      const icerik = await gorevService.dosya(dosya.IDCrmGorevDosya);
      if (icerik?.Base64) base64Indir(icerik);
    } catch (error) {
      toast.error((error as Error)?.message || "Belge indirilemedi.");
    } finally {
      setIniyor(false);
    }
  };

  return (
    <div className="group relative">
      <button
        type="button"
        onClick={indir}
        disabled={iniyor}
        className="flex h-14 w-52 items-center gap-2 rounded-md border border-border bg-muted/60 px-2.5 text-left transition-colors hover:bg-muted"
        title={`${dosya.DosyaAdi} — indir`}
      >
        {iniyor ? (
          <Loader2 className="size-5 shrink-0 animate-spin text-muted-foreground" />
        ) : (
          <FileText className="size-5 shrink-0 text-muted-foreground" />
        )}
        <span className="min-w-0 text-xs">
          <span className="block truncate font-medium">{dosya.DosyaAdi}</span>
          <span className="text-muted-foreground">{formatFileSize(dosya.Boyut)}</span>
        </span>
      </button>
      {onSil && <SilButonu onSil={onSil} ad={dosya.DosyaAdi} />}
    </div>
  );
}

/** Resmi büyük gösterir, indirme butonu ile. */
export function GorevDosyaOnizleme({
  dosya,
  onOpenChange,
}: {
  dosya: CrmGorevDosyaRow | null;
  onOpenChange: (open: boolean) => void;
}) {
  const { url, icerik, isLoading } = useDosyaUrl(dosya?.IDCrmGorevDosya ?? null, !!dosya);

  return (
    <Dialog open={!!dosya} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95svh] sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="truncate pr-6">{dosya?.DosyaAdi}</DialogTitle>
          <DialogDescription>
            {dosya ? `${formatFileSize(dosya.Boyut)}${dosya.Ad ? ` · ${dosya.Ad}` : ""}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-40 items-center justify-center overflow-auto rounded-md bg-muted">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- base64 önizleme
            <img src={url} alt={dosya?.DosyaAdi ?? ""} className="max-h-[70svh] w-auto object-contain" />
          ) : isLoading ? (
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          ) : (
            <ImageOff className="size-6 text-muted-foreground" />
          )}
        </div>
        <div className="flex justify-end">
          <Button type="button" size="sm" disabled={!icerik?.Base64} onClick={() => icerik && base64Indir(icerik)}>
            <Download className="size-4" />
            İndir
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
