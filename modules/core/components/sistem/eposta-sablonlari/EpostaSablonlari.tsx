"use client";

import { useMemo, useState } from "react";
import { Copy, Loader2, Mail, Paperclip, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/customs/ConfirmDialog";
import { RowActions, type RowAction } from "@/components/customs/RowActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { EPOSTA_OLAY_KODLARI, EPOSTA_OLAYLARI } from "@/lib/eposta/olaylar";
import {
  useDeleteEpostaSablon,
  useEpostaSablonlari,
  useVarsayilanEpostaSablon,
} from "@/modules/core/hooks/use-eposta";
import type { EpostaSablonRow } from "@/modules/core/types/eposta";

import { EpostaSablonDialog, type EpostaSablonModu } from "./EpostaSablonDialog";

/**
 * E-posta şablonları (Sistem → sadece ADMIN). Şablonlar olaya göre gruplu:
 * her olayın bir varsayılan şablonu vardır; gönderim penceresinde başka bir
 * aktif şablon seçilebilir. Metinler DB'de (EpostaSablon), olaylar kodda
 * (lib/eposta/olaylar.ts).
 */
const EpostaSablonlari = () => {
  const { data = [], isLoading, isError, refetch } = useEpostaSablonlari();
  const [mod, setMod] = useState<EpostaSablonModu | null>(null);
  const [silinecek, setSilinecek] = useState<EpostaSablonRow | null>(null);
  const varsayilan = useVarsayilanEpostaSablon();
  const sil = useDeleteEpostaSablon();

  const gruplar = useMemo(
    () => EPOSTA_OLAY_KODLARI.map((kod) => ({ olay: EPOSTA_OLAYLARI[kod], sablonlar: data.filter((s) => s.OlayKodu === kod) })),
    [data],
  );

  const varsayilanYap = async (s: EpostaSablonRow) => {
    try {
      await varsayilan.mutateAsync(s.IDEpostaSablon);
      toast.success(`"${s.Ad}" varsayılan şablon yapıldı.`);
    } catch (error) {
      toast.error((error as Error)?.message || "Varsayılan şablon değiştirilemedi.");
    }
  };

  const silOnayla = async () => {
    if (!silinecek) return;
    try {
      await sil.mutateAsync(silinecek.IDEpostaSablon);
      toast.success("Şablon silindi.");
      setSilinecek(null);
    } catch (error) {
      toast.error((error as Error)?.message || "Şablon silinemedi.");
    }
  };

  const aksiyonlar: RowAction<EpostaSablonRow>[] = [
    { label: "Düzenle", icon: Pencil, onClick: (s) => setMod({ tip: "duzenle", sablon: s }) },
    { label: "Kopyala", icon: Copy, onClick: (s) => setMod({ tip: "yeni", OlayKodu: s.OlayKodu, kaynak: s }) },
    { label: "Varsayılan Yap", icon: Star, hidden: (s) => s.Varsayilan, onClick: varsayilanYap },
    { divider: true },
    { label: "Sil", icon: Trash2, variant: "danger", hidden: (s) => s.Varsayilan, onClick: setSilinecek },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">E-posta Şablonları</h1>
        <p className="text-sm text-muted-foreground">
          Sistemden giden maillerin metinleri. Her işlemin bir varsayılan şablonu vardır; çerçeve şablonu logo ve
          alt bilgiyi taşır ve diğer şablonları sarar.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      ) : isError ? (
        <div className="py-8 text-center text-sm text-destructive">
          Şablonlar getirilemedi.{" "}
          <button type="button" className="underline" onClick={() => refetch()}>
            Tekrar dene
          </button>
        </div>
      ) : (
        gruplar.map(({ olay, sablonlar }) => (
          <section key={olay.kod} className="space-y-2 rounded-lg border p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Mail className="size-4 text-muted-foreground" /> {olay.ad}
                </h2>
                <p className="text-sm text-muted-foreground">{olay.aciklama}</p>
                {olay.ekler ? (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Paperclip className="size-3" /> Ek: {olay.ekler}
                  </p>
                ) : null}
              </div>
              <Button
                size="sm"
                appearance="outline"
                className="shrink-0"
                onClick={() => setMod({ tip: "yeni", OlayKodu: olay.kod })}
              >
                <Plus /> Yeni Şablon
              </Button>
            </div>

            {sablonlar.length ? (
              <ul className="divide-y rounded-md border">
                {sablonlar.map((s) => (
                  <li key={String(s.IDEpostaSablon)} className="flex items-center gap-3 px-3 py-2.5">
                    <button
                      type="button"
                      className="min-w-0 flex-1 text-left hover:underline"
                      onClick={() => setMod({ tip: "duzenle", sablon: s })}
                    >
                      <p className="truncate text-sm font-medium">{s.Ad}</p>
                      {olay.kod !== "CERCEVE" ? <p className="truncate text-xs text-muted-foreground">{s.Konu}</p> : null}
                    </button>
                    <span className="hidden shrink-0 text-xs text-muted-foreground sm:block">
                      {formatDate(s.GuncellemeTarihi ?? s.OlusturmaTarihi, "dd.MM.yyyy HH:mm")}
                      {s.GuncelleyenAdi ? ` · ${s.GuncelleyenAdi}` : ""}
                    </span>
                    {s.Varsayilan ? <Badge variant="primary">Varsayılan</Badge> : null}
                    {!s.Aktif ? <Badge variant="gray">Pasif</Badge> : null}
                    <RowActions row={s} actions={aksiyonlar} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                Bu işlem için şablon yok; mail gönderilemez. &quot;Yeni Şablon&quot; ile ekleyin.
              </p>
            )}
          </section>
        ))
      )}

      <EpostaSablonDialog mod={mod} onOpenChange={(v) => !v && setMod(null)} />

      <ConfirmDialog
        open={!!silinecek}
        onOpenChange={(v) => !v && setSilinecek(null)}
        title="Şablonu sil"
        description={
          silinecek
            ? `"${silinecek.Ad}" kalıcı olarak silinecek.${silinecek.GonderimSayisi ? ` Bu şablonla yapılmış ${silinecek.GonderimSayisi} gönderimin kaydı korunur.` : ""}`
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

export default EpostaSablonlari;
