"use client";

import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Loader2, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";

import { FormInput, FormSelect, FormSubmitButton } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGecikmeliDeger } from "@/hooks/use-gecikmeli-deger";
import {
  useEpostaGonder,
  useEpostaGonderimHazirlik,
  useEpostaGonderimOnizleme,
} from "@/modules/core/hooks/use-eposta";
import { epostaGonderSchema, type EpostaGonderForm } from "@/modules/core/schemas/eposta.schema";
import type { EpostaKaynak } from "@/modules/core/types/eposta";

import { EpostaOnizleme } from "./EpostaOnizleme";

type Props = {
  /** Verilince açılır. */
  kaynak: EpostaKaynak | null;
  onOpenChange: (open: boolean) => void;
  baslik: string;
  aciklama?: string;
  /** Gönderimden sonra tazelenecek sorgu key'leri (ör. teklif listesi, aktiviteler). */
  yenilenecekKeyler?: string[];
  onGonderildi?: () => void;
};

const BOS_FORM: EpostaGonderForm = { IDEpostaSablon: "", Alici: "", Cc: "", Konu: "", Mesaj: "" };

/**
 * Ortak e-posta gönderim penceresi (teklif, hesap ekstresi ...). Şablon,
 * alıcı ve mesaj seçilir; sağda gerçek veriyle doldurulmuş önizleme görünür.
 * PDF eki sunucuda, gönderim anında üretilir (önizlemedeki PDF'le aynı).
 */
export function EpostaGonderDialog({ kaynak, onOpenChange, baslik, aciklama, yenilenecekKeyler, onGonderildi }: Props) {
  const acik = kaynak != null;
  const hazirlik = useEpostaGonderimHazirlik(kaynak);
  const gonder = useEpostaGonder(yenilenecekKeyler);

  const form = useForm<EpostaGonderForm>({ resolver: zodResolver(epostaGonderSchema), defaultValues: BOS_FORM });
  const [IDEpostaSablon, mesaj, konu] = useWatch({ control: form.control, name: ["IDEpostaSablon", "Mesaj", "Konu"] });

  // Hazırlık gelince alıcı ve varsayılan şablon doldurulur (react-hook-form state'i, React state'i değil).
  const veri = hazirlik.data;
  useEffect(() => {
    if (!veri) return;
    form.reset({
      ...BOS_FORM,
      Alici: veri.VarsayilanAlici ?? "",
      IDEpostaSablon: String(veri.Sablonlar.find((s) => s.Varsayilan)?.IDEpostaSablon ?? veri.Sablonlar[0]?.IDEpostaSablon ?? ""),
    });
  }, [veri, form]);

  const sablonSecenekleri = useMemo(
    () =>
      (veri?.Sablonlar ?? []).map((s) => ({
        value: String(s.IDEpostaSablon),
        label: s.Varsayilan ? `${s.Ad} (varsayılan)` : s.Ad,
      })),
    [veri],
  );

  // Mesaj yazılırken her tuşta değil, durunca önizlenir.
  const gecikmeliMesaj = useGecikmeliDeger(mesaj, 500);
  const onizlemeParams = useMemo(
    () =>
      kaynak && veri && IDEpostaSablon
        ? { ...kaynak, IDEpostaSablon, Mesaj: gecikmeliMesaj?.trim() || null }
        : null,
    [kaynak, veri, IDEpostaSablon, gecikmeliMesaj],
  );
  const onizleme = useEpostaGonderimOnizleme(onizlemeParams);

  const kapat = (v: boolean) => {
    if (!v) form.reset(BOS_FORM);
    onOpenChange(v);
  };

  const onSubmit = async (f: EpostaGonderForm) => {
    if (!kaynak) return;
    try {
      await gonder.mutateAsync({
        ...kaynak,
        IDEpostaSablon: f.IDEpostaSablon || null,
        Alici: f.Alici,
        Cc: f.Cc,
        Konu: f.Konu,
        Mesaj: f.Mesaj,
      });
      toast.success(`E-posta gönderildi: ${f.Alici}`);
      onGonderildi?.();
      kapat(false);
    } catch (error) {
      toast.error((error as Error)?.message || "E-posta gönderilemedi.");
    }
  };

  const sablonYok = !!veri && !veri.Sablonlar.length;

  return (
    <Dialog open={acik} onOpenChange={kapat}>
      <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{baslik}</DialogTitle>
          {aciklama ? <DialogDescription>{aciklama}</DialogDescription> : <DialogDescription className="sr-only">{baslik}</DialogDescription>}
        </DialogHeader>

        {hazirlik.isLoading ? (
          <div className="flex h-60 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        ) : hazirlik.isError ? (
          <div className="space-y-3 py-8 text-center text-sm">
            <p className="text-destructive">{(hazirlik.error as Error)?.message || "E-posta bilgileri alınamadı."}</p>
            <Button size="sm" appearance="outline" onClick={() => hazirlik.refetch()}>
              Tekrar dene
            </Button>
          </div>
        ) : (
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
              <div className="space-y-3">
                {sablonYok ? (
                  <p className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                    Bu işlem için aktif e-posta şablonu yok. Sistem → E-posta Şablonları ekranından ekleyin.
                  </p>
                ) : (
                  <FormSelect control={form.control} name="IDEpostaSablon" label="Şablon" options={sablonSecenekleri} />
                )}
                <FormInput
                  control={form.control}
                  name="Alici"
                  label="Alıcı"
                  required
                  placeholder="ornek@firma.com"
                  description="Birden fazla adres virgülle ayrılır."
                  autoComplete="off"
                />
                <FormInput control={form.control} name="Cc" label="Bilgi (CC)" autoComplete="off" />
                <FormInput
                  control={form.control}
                  name="Konu"
                  label="Konu"
                  placeholder={onizleme.data?.Konu ?? ""}
                  description="Boş bırakılırsa şablondaki konu kullanılır."
                />
                <FormInput
                  control={form.control}
                  name="Mesaj"
                  label="Mesaj"
                  type="textarea"
                  rows={5}
                  description="Boş bırakılırsa şablondaki varsayılan metin kullanılır."
                />
                {veri?.EkAdlari.length ? (
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Ekler</p>
                    {veri.EkAdlari.map((ad) => (
                      <p key={ad} className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <Paperclip className="size-3.5 shrink-0" />
                        <span className="truncate">{ad}</span>
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <p className="truncate text-sm">
                  <span className="text-muted-foreground">Konu: </span>
                  <span className="font-medium">{konu?.trim() || onizleme.data?.Konu || "..."}</span>
                </p>
                <EpostaOnizleme
                  html={onizleme.data?.Html}
                  yukleniyor={onizleme.isFetching}
                  hata={onizleme.isError && !onizleme.data ? "Önizleme oluşturulamadı." : null}
                  className="h-[60svh]"
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" appearance="outline" onClick={() => kapat(false)} disabled={gonder.isPending}>
                Vazgeç
              </Button>
              <FormSubmitButton loading={gonder.isPending} disabled={sablonYok}>
                <Send /> Gönder
              </FormSubmitButton>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
