"use client";

import { Loader2, Mail, Paperclip } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { useEpostaLoglari } from "@/modules/core/hooks/use-eposta";
import { EPOSTA_LOG_DURUM, logEkAdlari } from "@/modules/core/lib/eposta";
import type { DbId } from "@/modules/core/types/eposta";

type Props = {
  /** "CrmTeklif" + IDCrmTeklif, "CrmKisi" + IDCrmKisi. */
  kaynak: string;
  kaynakId: DbId | null | undefined;
  enabled?: boolean;
  /** Başlık (verilmezse "E-posta gönderimleri"). */
  baslik?: string;
};

/** Bir kayda gönderilen e-postalar (en yeni üstte). Hiç gönderim yoksa hiçbir şey göstermez. */
export function EpostaGecmisi({ kaynak, kaynakId, enabled = true, baslik = "E-posta gönderimleri" }: Props) {
  const { data, isLoading } = useEpostaLoglari(
    kaynakId != null && kaynakId !== "" ? { Kaynak: kaynak, KaynakID: kaynakId } : null,
    enabled,
  );

  if (isLoading) {
    return (
      <div className="flex justify-center py-3 text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
      </div>
    );
  }
  if (!data?.length) return null;

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-sm font-semibold">
        <Mail className="size-4" /> {baslik}
      </p>
      <ul className="divide-y rounded-lg border">
        {data.map((l) => {
          const durum = EPOSTA_LOG_DURUM[l.Durum];
          const ekler = logEkAdlari(l);
          return (
            <li key={String(l.IDEpostaLog)} className="space-y-1 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {formatDate(l.GonderimTarihi ?? l.OlusturmaTarihi, "dd.MM.yyyy HH:mm")}
                  {l.GonderenKullaniciAdi ? ` · ${l.GonderenKullaniciAdi}` : ""}
                </span>
                <Badge variant={durum?.variant ?? "default"}>{durum?.label ?? l.Durum}</Badge>
              </div>
              <p className="break-all">
                <span className="text-muted-foreground">Kime: </span>
                {l.Alici}
                {l.Cc ? <span className="text-muted-foreground"> · CC: {l.Cc}</span> : null}
              </p>
              <p className="font-medium">{l.Konu}</p>
              {ekler.length ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Paperclip className="size-3" /> {ekler.join(", ")}
                </p>
              ) : null}
              {l.Durum === 3 && l.Hata ? <p className="text-xs break-all text-destructive">{l.Hata}</p> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
