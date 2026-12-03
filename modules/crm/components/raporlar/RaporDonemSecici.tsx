"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  RAPOR_DONEMLERI,
  RAPOR_DONEM_VARSAYILAN,
  donemHatasi,
  raporDonemAraligi,
  type RaporDonemTipi,
} from "@/modules/crm/lib/rapor";
import type { CrmRaporDonem } from "@/modules/crm/types/rapor";

/**
 * Raporun dönem seçimi. Özel aralıkta tarihler ayrı tutulur; hatalıyken
 * `donem` yine döner ama `hata` doludur (hook sorgu atmaz, ekranda mesaj çıkar).
 */
export function useRaporDonemi() {
  const [tip, setTip] = useState<RaporDonemTipi>(RAPOR_DONEM_VARSAYILAN);
  const [ozel, setOzel] = useState<CrmRaporDonem>(() => raporDonemAraligi(RAPOR_DONEM_VARSAYILAN));

  const donem = tip === "ozel" ? ozel : raporDonemAraligi(tip);
  const hata = tip === "ozel" ? donemHatasi(ozel) : null;

  return { tip, setTip, ozel, setOzel, donem, hata };
}

type Props = ReturnType<typeof useRaporDonemi>;

export function RaporDonemSecici({ tip, setTip, ozel, setOzel, donem }: Props) {
  const tipDegisti = (v: string) => {
    const yeni = v as RaporDonemTipi;
    // Özel aralığa geçerken o an görünen dönemle başlasın, kullanıcı oradan değiştirsin.
    if (yeni === "ozel") setOzel(donem);
    setTip(yeni);
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <Select value={tip} onValueChange={tipDegisti}>
        <SelectTrigger className="w-full sm:w-40" aria-label="Dönem">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RAPOR_DONEMLERI.map((d) => (
            <SelectItem key={d.value} value={d.value}>
              {d.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {tip === "ozel" ? (
        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Başlangıç"
            className="w-full sm:w-40"
            value={ozel.Baslangic}
            onChange={(e) => setOzel((o) => ({ ...o, Baslangic: e.target.value }))}
          />
          <span className="text-muted-foreground">–</span>
          <Input
            type="date"
            aria-label="Bitiş"
            className="w-full sm:w-40"
            value={ozel.Bitis}
            onChange={(e) => setOzel((o) => ({ ...o, Bitis: e.target.value }))}
          />
        </div>
      ) : null}
    </div>
  );
}
