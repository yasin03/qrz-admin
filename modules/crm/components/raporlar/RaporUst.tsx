"use client";

import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";

import { donemMetni, oncekiDonem } from "@/modules/crm/lib/rapor";
import { RaporDonemSecici, type useRaporDonemi } from "./RaporDonemSecici";

type Props = {
  baslik: string;
  donemi: ReturnType<typeof useRaporDonemi>;
  /** Dönem değişip yeni veri gelirken eski sonuç ekranda kalır; küçük bir gösterge yeter. */
  yenileniyor?: boolean;
  children: ReactNode;
};

/** Rapor sayfası iskeleti: başlık + dönem seçici, dönem açıklaması, içerik. */
export function RaporUst({ baslik, donemi, yenileniyor, children }: Props) {
  const { donem, hata } = donemi;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="space-y-1">
          <h1 className="mb-0 flex items-center gap-2 text-xl font-bold sm:text-2xl">
            {baslik}
            {yenileniyor ? <Loader2 className="size-4 animate-spin text-muted-foreground" /> : null}
          </h1>
          {!hata ? (
            <p className="text-sm text-muted-foreground">
              {donemMetni(donem)} · karşılaştırma: {donemMetni(oncekiDonem(donem))}
            </p>
          ) : null}
        </div>
        <RaporDonemSecici {...donemi} />
      </div>

      {hata ? (
        <p className="rounded-xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {hata}
        </p>
      ) : (
        children
      )}
    </div>
  );
}
