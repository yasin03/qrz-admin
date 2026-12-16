"use client";

import { useEffect, useMemo } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormInput, FormLabel, FormSelect, FormSubmitButton, FormSwitch } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useEpostaSablonlari,
  useInsertEpostaOtomasyon,
  useUpdateEpostaOtomasyon,
} from "@/modules/core/hooks/use-eposta";
import { gunFarkiMetni } from "@/modules/core/lib/eposta";
import { epostaOtomasyonSchema, type EpostaOtomasyonForm } from "@/modules/core/schemas/eposta.schema";
import type { EpostaOlayKodu, EpostaOtomasyonRow } from "@/modules/core/types/eposta";

/** Düzenle: mevcut kural. Yeni: olay. */
export type EpostaOtomasyonModu =
  | { tip: "duzenle"; kural: EpostaOtomasyonRow }
  | { tip: "yeni"; OlayKodu: EpostaOlayKodu };

type Props = {
  mod: EpostaOtomasyonModu | null;
  onOpenChange: (open: boolean) => void;
};

// Select boş değer kabul etmediği için "olayın varsayılan şablonu" = "0".
const VARSAYILAN_SABLON = "0";

const YON_SECENEKLERI = [
  { value: "once", label: "Bitişten önce" },
  { value: "sonra", label: "Bitişten sonra" },
];

function formVarsayilan(mod: EpostaOtomasyonModu | null): EpostaOtomasyonForm {
  if (mod?.tip === "duzenle") {
    const k = mod.kural;
    return {
      Ad: k.Ad,
      Gun: String(Math.abs(k.GunFarki)),
      Yon: k.GunFarki > 0 ? "sonra" : "once",
      IDEpostaSablon: k.IDEpostaSablon != null ? String(k.IDEpostaSablon) : VARSAYILAN_SABLON,
      Aktif: !!k.Aktif,
    };
  }
  return { Ad: "", Gun: "", Yon: "once", IDEpostaSablon: VARSAYILAN_SABLON, Aktif: true };
}

/** Otomasyon kuralı ekle / düzenle: kaç gün önce / sonra, hangi şablonla. */
export function EpostaOtomasyonDialog({ mod, onOpenChange }: Props) {
  const olay = mod ? (mod.tip === "duzenle" ? mod.kural.OlayKodu : mod.OlayKodu) : null;
  const insert = useInsertEpostaOtomasyon();
  const update = useUpdateEpostaOtomasyon();
  const { data: sablonlar = [] } = useEpostaSablonlari(!!mod);

  const form = useForm<EpostaOtomasyonForm>({
    resolver: zodResolver(epostaOtomasyonSchema),
    defaultValues: formVarsayilan(null),
  });
  useEffect(() => {
    if (mod) form.reset(formVarsayilan(mod));
  }, [mod, form]);

  const [gun, yon] = useWatch({ control: form.control, name: ["Gun", "Yon"] });
  const gunFarki = (yon === "sonra" ? 1 : -1) * Number(gun || 0);

  const sablonSecenekleri = useMemo(() => {
    const olayinkiler = sablonlar.filter((s) => s.OlayKodu === olay && s.Aktif);
    const varsayilan = olayinkiler.find((s) => s.Varsayilan);
    return [
      { value: VARSAYILAN_SABLON, label: `Varsayılan şablon${varsayilan ? ` (${varsayilan.Ad})` : ""}` },
      ...olayinkiler.filter((s) => !s.Varsayilan).map((s) => ({ value: String(s.IDEpostaSablon), label: s.Ad })),
    ];
  }, [sablonlar, olay]);

  const isPending = insert.isPending || update.isPending;

  const onSubmit = async (f: EpostaOtomasyonForm) => {
    if (!mod || !olay) return;
    const alanlar = {
      Ad: f.Ad,
      GunFarki: (f.Yon === "sonra" ? 1 : -1) * Number(f.Gun),
      IDEpostaSablon: f.IDEpostaSablon === VARSAYILAN_SABLON ? null : f.IDEpostaSablon,
      Aktif: f.Aktif,
    };
    try {
      if (mod.tip === "duzenle") {
        await update.mutateAsync({ ...alanlar, IDEpostaOtomasyon: mod.kural.IDEpostaOtomasyon });
        toast.success("Kural güncellendi.");
      } else {
        await insert.mutateAsync({ ...alanlar, OlayKodu: olay });
        toast.success("Kural eklendi.");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error((error as Error)?.message || "Kural kaydedilemedi.");
    }
  };

  return (
    <Dialog open={!!mod} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{mod?.tip === "duzenle" ? "Kuralı Düzenle" : "Yeni Kural"}</DialogTitle>
          <DialogDescription>Abonelik bitiş tarihine göre hatırlatmanın hangi gün gideceği.</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormInput control={form.control} name="Ad" label="Kural adı" placeholder="Örn. 30 gün kala" required />
          <FormLabel label="Ne zaman">
            <div className="flex gap-2">
              <FormInput control={form.control} name="Gun" format="number" placeholder="Gün" className="w-24" />
              <FormSelect control={form.control} name="Yon" options={YON_SECENEKLERI} className="flex-1" />
            </div>
          </FormLabel>
          {gun ? <p className="-mt-2 text-xs text-muted-foreground">{gunFarkiMetni(gunFarki)}</p> : null}
          <FormSelect control={form.control} name="IDEpostaSablon" label="Şablon" options={sablonSecenekleri} />
          <FormSwitch control={form.control} name="Aktif" label="Aktif" vertical={false} />

          <DialogFooter>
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
