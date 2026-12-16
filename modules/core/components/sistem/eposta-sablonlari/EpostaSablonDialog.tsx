"use client";

import { useEffect, useMemo, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Paperclip, Send, TriangleAlert } from "lucide-react";
import { toast } from "sonner";

import { FormInput, FormSubmitButton, FormSwitch } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useGecikmeliDeger } from "@/hooks/use-gecikmeli-deger";
import { EPOSTA_OLAYLARI, olayDegiskenleri, type EpostaOlayKodu } from "@/lib/eposta/olaylar";
import { cn } from "@/lib/utils";
import { EpostaOnizleme } from "@/modules/core/components/eposta/EpostaOnizleme";
import {
  useEpostaSablonOnizleme,
  useInsertEpostaSablon,
  useTestEpostaSablon,
  useUpdateEpostaSablon,
} from "@/modules/core/hooks/use-eposta";
import { epostaSablonSchema, type EpostaSablonForm } from "@/modules/core/schemas/eposta.schema";
import type { EpostaSablonRow } from "@/modules/core/types/eposta";

/** Düzenle: mevcut şablon. Yeni: olay + (kopyalanıyorsa) kaynak şablon. */
export type EpostaSablonModu =
  | { tip: "duzenle"; sablon: EpostaSablonRow }
  | { tip: "yeni"; OlayKodu: EpostaOlayKodu; kaynak?: EpostaSablonRow };

type Props = {
  mod: EpostaSablonModu | null;
  onOpenChange: (open: boolean) => void;
};

const BOS: EpostaSablonForm = { Ad: "", Konu: "", Govde: "", CerceveKullan: true, Aktif: true };

function formVarsayilan(mod: EpostaSablonModu | null): EpostaSablonForm {
  if (!mod) return BOS;
  if (mod.tip === "duzenle") {
    const s = mod.sablon;
    return { Ad: s.Ad, Konu: s.Konu, Govde: s.Govde, CerceveKullan: !!s.CerceveKullan, Aktif: !!s.Aktif };
  }
  const k = mod.kaynak;
  if (k) return { Ad: `${k.Ad} (kopya)`, Konu: k.Konu, Govde: k.Govde, CerceveKullan: !!k.CerceveKullan, Aktif: true };
  return { ...BOS, Konu: mod.OlayKodu === "CERCEVE" ? "-" : "", CerceveKullan: mod.OlayKodu !== "CERCEVE" };
}

/**
 * Şablon ekle / düzenle: solda konu + HTML gövde ve değişken listesi
 * (tıklayınca imlecin olduğu yere eklenir), sağda örnek veriyle canlı önizleme.
 */
export function EpostaSablonDialog({ mod, onOpenChange }: Props) {
  const olay: EpostaOlayKodu | null = mod ? (mod.tip === "duzenle" ? mod.sablon.OlayKodu : mod.OlayKodu) : null;
  const olayTanim = olay ? EPOSTA_OLAYLARI[olay] : null;
  const cerceveMi = olay === "CERCEVE";
  const varsayilanSablon = mod?.tip === "duzenle" && mod.sablon.Varsayilan;

  const insert = useInsertEpostaSablon();
  const update = useUpdateEpostaSablon();
  const test = useTestEpostaSablon();

  const form = useForm<EpostaSablonForm>({ resolver: zodResolver(epostaSablonSchema), defaultValues: BOS });
  useEffect(() => {
    if (mod) form.reset(formVarsayilan(mod));
  }, [mod, form]);

  const [konu, govde, cerceveKullan] = useWatch({ control: form.control, name: ["Konu", "Govde", "CerceveKullan"] });
  const gecikmeli = useGecikmeliDeger({ konu, govde, cerceveKullan }, 500);
  const onizlemeParams = useMemo(
    () =>
      olay && gecikmeli.govde?.trim()
        ? { OlayKodu: olay, Konu: gecikmeli.konu ?? "", Govde: gecikmeli.govde, CerceveKullan: !cerceveMi && gecikmeli.cerceveKullan }
        : null,
    [olay, cerceveMi, gecikmeli],
  );
  const onizleme = useEpostaSablonOnizleme(onizlemeParams);

  // Değişkeni gövdede imlecin olduğu yere ekler.
  const govdeRef = useRef<HTMLTextAreaElement | null>(null);
  const degiskenEkle = (ad: string, html?: boolean) => {
    const etiket = html ? `{{{${ad}}}}` : `{{${ad}}}`;
    const el = govdeRef.current;
    const mevcut = form.getValues("Govde") ?? "";
    const bas = el?.selectionStart ?? mevcut.length;
    const son = el?.selectionEnd ?? mevcut.length;
    form.setValue("Govde", mevcut.slice(0, bas) + etiket + mevcut.slice(son), { shouldDirty: true });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(bas + etiket.length, bas + etiket.length);
    });
  };

  const isPending = insert.isPending || update.isPending;

  const onSubmit = async (f: EpostaSablonForm) => {
    if (!mod || !olay) return;
    const alanlar = { ...f, CerceveKullan: !cerceveMi && f.CerceveKullan };
    try {
      if (mod.tip === "duzenle") {
        await update.mutateAsync({ ...alanlar, IDEpostaSablon: mod.sablon.IDEpostaSablon });
        toast.success("Şablon güncellendi.");
      } else {
        await insert.mutateAsync({ ...alanlar, OlayKodu: olay });
        toast.success("Şablon eklendi.");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error((error as Error)?.message || "Şablon kaydedilemedi.");
    }
  };

  const testGonder = async () => {
    if (!olay) return;
    const f = form.getValues();
    if (!f.Govde?.trim()) {
      toast.error("Önce şablon gövdesini yazın.");
      return;
    }
    try {
      const { Alici } = await test.mutateAsync({
        OlayKodu: olay,
        Konu: f.Konu,
        Govde: f.Govde,
        CerceveKullan: !cerceveMi && f.CerceveKullan,
        IDEpostaSablon: mod?.tip === "duzenle" ? mod.sablon.IDEpostaSablon : null,
      });
      toast.success(`Test maili gönderildi: ${Alici}`);
    } catch (error) {
      toast.error((error as Error)?.message || "Test maili gönderilemedi.");
    }
  };

  const bilinmeyen = onizleme.data?.BilinmeyenDegiskenler ?? [];

  return (
    <Dialog open={!!mod} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>
            {mod?.tip === "duzenle" ? "Şablonu Düzenle" : "Yeni Şablon"}
            {olayTanim ? ` — ${olayTanim.ad}` : ""}
          </DialogTitle>
          <DialogDescription>{olayTanim?.aciklama}</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="min-w-0 space-y-3">
              <FormInput control={form.control} name="Ad" label="Şablon adı" required />
              {!cerceveMi && <FormInput control={form.control} name="Konu" label="Konu" required />}

              <Controller
                control={form.control}
                name="Govde"
                render={({ field, fieldState }) => (
                  <div className="space-y-1.5">
                    <Label htmlFor="eposta-sablon-govde">
                      Gövde (HTML) <span className="text-destructive">*</span>
                    </Label>
                    <Textarea
                      id="eposta-sablon-govde"
                      {...field}
                      ref={(el) => {
                        field.ref(el);
                        govdeRef.current = el;
                      }}
                      rows={16}
                      spellCheck={false}
                      className="font-mono text-xs leading-relaxed"
                    />
                    {fieldState.error ? <p className="text-sm text-destructive">{fieldState.error.message}</p> : null}
                  </div>
                )}
              />

              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {!cerceveMi && (
                  <FormSwitch control={form.control} name="CerceveKullan" label="Çerçeve kullan (logo, alt bilgi)" vertical={false} />
                )}
                <FormSwitch
                  control={form.control}
                  name="Aktif"
                  label="Aktif"
                  vertical={false}
                  disabled={!!varsayilanSablon}
                />
              </div>
              {varsayilanSablon ? (
                <p className="text-xs text-muted-foreground">Varsayılan şablon pasif yapılamaz.</p>
              ) : null}

              {olay ? (
                <div className="space-y-1.5 rounded-lg border p-3">
                  <p className="text-sm font-medium">Değişkenler</p>
                  <p className="text-xs text-muted-foreground">
                    Tıklayınca gövdede imlecin olduğu yere eklenir. {"{{x}}"} güvenli metin, {"{{{x}}}"} hazır HTML
                    basar. Koşul: {"{{#x}}...{{/x}}"} (doluysa), {"{{^x}}...{{/x}}"} (boşsa).
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {olayDegiskenleri(olay).map((d) => (
                      <button
                        key={d.ad}
                        type="button"
                        title={d.aciklama}
                        onClick={() => degiskenEkle(d.ad, d.html)}
                        className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs hover:bg-muted"
                      >
                        {d.html ? `{{{${d.ad}}}}` : `{{${d.ad}}}`}
                      </button>
                    ))}
                  </div>
                  {olayTanim?.ekler ? (
                    <p className="flex items-center gap-1.5 pt-1 text-xs text-muted-foreground">
                      <Paperclip className="size-3" /> Otomatik ek: {olayTanim.ekler}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="min-w-0 space-y-1.5">
              <p className="truncate text-sm">
                <span className="text-muted-foreground">Önizleme (örnek veriyle)</span>
                {!cerceveMi && onizleme.data?.Konu ? (
                  <>
                    <span className="text-muted-foreground"> · Konu: </span>
                    <span className="font-medium">{onizleme.data.Konu}</span>
                  </>
                ) : null}
              </p>
              {bilinmeyen.length ? (
                <p className="flex items-start gap-1.5 rounded-md bg-yellow-100 p-2 text-xs text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                  <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                  Bu olayda olmayan değişken: {bilinmeyen.join(", ")}. Gönderimde boş kalır.
                </p>
              ) : null}
              <EpostaOnizleme
                html={onizlemeParams ? onizleme.data?.Html : "<p style='font-family:sans-serif;color:#888;padding:16px'>Gövde boş.</p>"}
                yukleniyor={onizleme.isFetching}
                hata={onizleme.isError && !onizleme.data ? "Önizleme oluşturulamadı." : null}
                className={cn("h-[60svh]")}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" appearance="outline" onClick={testGonder} disabled={test.isPending || isPending}>
              <Send /> {test.isPending ? "Gönderiliyor..." : "Kendime Test Gönder"}
            </Button>
            <Button type="button" appearance="outline" onClick={() => onOpenChange(false)} disabled={isPending}>
              Vazgeç
            </Button>
            <FormSubmitButton loading={isPending} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
