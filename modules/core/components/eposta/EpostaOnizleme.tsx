"use client";

import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  html: string | null | undefined;
  yukleniyor?: boolean;
  hata?: string | null;
  className?: string;
};

/**
 * Mail HTML'inin önizlemesi. Şablon admin tarafından düzenlendiği ve müşteri
 * verisi içerdiği için iframe sandbox'lıdır: script çalışmaz, sayfaya erişemez.
 */
export function EpostaOnizleme({ html, yukleniyor, hata, className }: Props) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg border bg-muted/30", className)}>
      {hata ? (
        <div className="flex h-full items-center justify-center p-4 text-center text-sm text-destructive">{hata}</div>
      ) : html ? (
        <iframe srcDoc={html} sandbox="" title="E-posta önizleme" className="size-full bg-white" />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      )}
      {yukleniyor && html ? (
        <div className="absolute top-2 right-2 rounded-md bg-background/80 p-1.5 shadow-sm">
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        </div>
      ) : null}
    </div>
  );
}
