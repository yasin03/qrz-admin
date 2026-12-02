"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { History, Loader2, Pencil, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { emojiOnlyCount } from "@/modules/core/components/destek/destek-utils";
import { parseYerel } from "@/modules/core/lib/ajanda";
import {
  useDeleteCrmGorevDosya,
  useDeleteCrmGorevYorum,
  useInsertCrmGorevYorum,
  useUpdateCrmGorevYorum,
} from "@/modules/crm/hooks/use-gorev";
import { basHarfler } from "@/modules/crm/lib/gorev";
import type {
  CrmGorevDosyaRow,
  CrmGorevYeniDosya,
  CrmGorevYorumRow,
  DbId,
} from "@/modules/crm/types/gorev";

import { GorevDosyalari } from "./GorevDosyalari";
import { GorevMesajKutusu } from "./GorevMesajKutusu";

type Props = {
  IDCrmGorev: DbId;
  yorumlar: CrmGorevYorumRow[];
  /** Görevin tüm belgeleri; yorumunkiler IDCrmGorevYorum ile eşlenir. */
  dosyalar: CrmGorevDosyaRow[];
  benimID: string | null;
  /** Görevi oluşturan (belge silme yetkisi). */
  olusturanID: DbId;
  /** false → durum değişikliği (sistem) satırları gizlenir. */
  gecmisGoster?: boolean;
};

const zaman = (v: string) => {
  const d = parseYerel(v);
  return d ? format(d, "dd.MM.yyyy HH:mm") : "";
};

/**
 * Görevin yorum akışı (eskiden yeniye) + yorum yazma.
 * Sistem satırları (durum değişiklikleri) `gecmisGoster` ile tarihçe olarak
 * araya girer; varsayılan gizli (yorumları bastırmasın).
 * Şirketteki herkes yorum yazar; düzenle / sil sadece yazan.
 */
export function GorevYorumlari({
  IDCrmGorev,
  yorumlar: tumYorumlar,
  dosyalar,
  benimID,
  olusturanID,
  gecmisGoster = false,
}: Props) {
  const yorumlar = gecmisGoster ? tumYorumlar : tumYorumlar.filter((y) => y.Tip === 1);
  const [metin, setMetin] = useState("");
  const [yeniDosyalar, setYeniDosyalar] = useState<CrmGorevYeniDosya[]>([]);
  const [okunuyor, setOkunuyor] = useState(false);
  const [silinecek, setSilinecek] = useState<CrmGorevYorumRow | null>(null);
  const [silinecekDosya, setSilinecekDosya] = useState<CrmGorevDosyaRow | null>(null);

  const insert = useInsertCrmGorevYorum();
  const sil = useDeleteCrmGorevYorum();
  const dosyaSil = useDeleteCrmGorevDosya();

  const yorumDosyalari = useMemo(() => {
    const harita = new Map<string, CrmGorevDosyaRow[]>();
    for (const d of dosyalar) {
      if (d.IDCrmGorevYorum == null) continue;
      const key = String(d.IDCrmGorevYorum);
      harita.set(key, [...(harita.get(key) ?? []), d]);
    }
    return harita;
  }, [dosyalar]);

  const gonderilebilir = (metin.trim().length > 0 || yeniDosyalar.length > 0) && !insert.isPending && !okunuyor;

  const gonder = async () => {
    if (!gonderilebilir) return;
    try {
      await insert.mutateAsync({ IDCrmGorev, Metin: metin, Dosyalar: yeniDosyalar });
      setMetin("");
      setYeniDosyalar([]);
    } catch (error) {
      toast.error((error as Error)?.message || "Yorum gönderilemedi.");
    }
  };

  const yorumSil = async () => {
    if (!silinecek) return;
    try {
      await sil.mutateAsync(silinecek.IDCrmGorevYorum);
      setSilinecek(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Yorum silinemedi.");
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

  const dosyaSilinebilir = (d: CrmGorevDosyaRow) =>
    benimID != null && (String(d.IDKullanici) === benimID || String(olusturanID) === benimID);

  return (
    <div className="space-y-4">
      {yorumlar.length === 0 ? (
        <p className="text-sm text-muted-foreground">Henüz yorum yok. İlk yorumu siz yazın.</p>
      ) : (
        <ol className="space-y-3">
          {yorumlar.map((y) =>
            y.Tip === 2 ? (
              <SistemSatiri key={String(y.IDCrmGorevYorum)} y={y} />
            ) : (
              <Yorum
                key={String(y.IDCrmGorevYorum)}
                y={y}
                dosyalar={yorumDosyalari.get(String(y.IDCrmGorevYorum)) ?? []}
                benim={benimID != null && String(y.IDKullanici) === benimID}
                onSil={() => setSilinecek(y)}
                onDosyaSil={setSilinecekDosya}
                dosyaSilinebilir={dosyaSilinebilir}
              />
            ),
          )}
        </ol>
      )}

      <GorevMesajKutusu
        value={metin}
        onChange={setMetin}
        dosyalar={yeniDosyalar}
        onDosyalarChange={setYeniDosyalar}
        onOkunuyorChange={setOkunuyor}
        onGonder={gonder}
        maxLength={2000}
        rows={2}
        placeholder="Yorum yazın... (Ctrl + Enter ile gönderin)"
        disabled={insert.isPending}
        sagAksiyon={
          <Button type="button" size="sm" onClick={gonder} disabled={!gonderilebilir}>
            {insert.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
            Gönder
          </Button>
        }
      />

      <ConfirmDialog
        open={!!silinecek}
        onOpenChange={(v) => !v && setSilinecek(null)}
        title="Yorumu sil"
        description="Yorum ve ekli belgeleri kalıcı olarak silinecek."
        confirmLabel="Sil"
        variant="danger"
        isLoading={sil.isPending}
        onConfirm={yorumSil}
      />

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
    </div>
  );
}

/** Durum değişikliği: "Ali · Devam ediyor → Test · 02.12.2026 14:30" */
function SistemSatiri({ y }: { y: CrmGorevYorumRow }) {
  return (
    <li className="flex items-center gap-2 pl-1 text-xs text-muted-foreground">
      <History className="size-3.5 shrink-0" />
      <span>
        <span className="font-medium text-foreground">{y.Ad ?? "Kullanıcı"}</span> durumu değiştirdi:{" "}
        <span className="font-medium">{y.Metin}</span> · {zaman(y.OlusturmaTarihi)}
      </span>
    </li>
  );
}

function Yorum({
  y,
  dosyalar,
  benim,
  onSil,
  onDosyaSil,
  dosyaSilinebilir,
}: {
  y: CrmGorevYorumRow;
  dosyalar: CrmGorevDosyaRow[];
  benim: boolean;
  onSil: () => void;
  onDosyaSil: (d: CrmGorevDosyaRow) => void;
  dosyaSilinebilir: (d: CrmGorevDosyaRow) => boolean;
}) {
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [taslak, setTaslak] = useState("");
  const update = useUpdateCrmGorevYorum();

  // WhatsApp'taki gibi 1-3 emojilik yorum büyük gösterilir.
  const emojiSayisi = emojiOnlyCount(y.Metin);
  const buyukEmoji = emojiSayisi > 0 && emojiSayisi <= 3 && dosyalar.length === 0;

  const kaydet = async () => {
    try {
      await update.mutateAsync({ IDCrmGorevYorum: y.IDCrmGorevYorum, Metin: taslak });
      setDuzenleniyor(false);
    } catch (error) {
      toast.error((error as Error)?.message || "Yorum güncellenemedi.");
    }
  };

  return (
    <li className="group flex gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
        {basHarfler(y.Ad)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium">{y.Ad ?? "Kullanıcı"}</span>
          <span className="text-xs text-muted-foreground">
            {zaman(y.OlusturmaTarihi)}
            {y.GuncellemeTarihi && " · düzenlendi"}
          </span>
          {benim && !duzenleniyor && (
            <span className="ml-auto flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-sm:opacity-100">
              <button
                type="button"
                onClick={() => {
                  setTaslak(y.Metin ?? "");
                  setDuzenleniyor(true);
                }}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Yorumu düzenle"
              >
                <Pencil className="size-3.5" />
              </button>
              <button
                type="button"
                onClick={onSil}
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                aria-label="Yorumu sil"
              >
                <Trash2 className="size-3.5" />
              </button>
            </span>
          )}
        </div>

        {duzenleniyor ? (
          <div className="mt-1 space-y-2">
            <GorevMesajKutusu
              value={taslak}
              onChange={setTaslak}
              dosyalar={[]}
              onDosyalarChange={() => {}}
              dosyaEklenebilir={false}
              maxLength={2000}
              rows={2}
              onGonder={kaydet}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" appearance="outline" onClick={() => setDuzenleniyor(false)}>
                Vazgeç
              </Button>
              <Button type="button" size="sm" onClick={kaydet} disabled={update.isPending}>
                {update.isPending && <Loader2 className="size-4 animate-spin" />}
                Kaydet
              </Button>
            </div>
          </div>
        ) : (
          y.Metin && (
            <p className={cn("mt-0.5 text-sm whitespace-pre-wrap wrap-break-word", buyukEmoji && "text-4xl/tight")}>
              {y.Metin}
            </p>
          )
        )}

        <GorevDosyalari dosyalar={dosyalar} onSil={onDosyaSil} silinebilir={dosyaSilinebilir} className="mt-2" />
      </div>
    </li>
  );
}
