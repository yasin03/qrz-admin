"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormInput } from "@/components/forms";
import { formatSaat } from "@/lib/format";
import { useUpdatePdksSaat } from "@/modules/bordro/hooks/use-pdks";
import type {
  PDKSSelectResponseType,
  PdksYon,
} from "@/modules/bordro/types/pdks";

type FormValues = { Giris: string; Cikis: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kayit: PDKSSelectResponseType | null;
};

/**
 * PDKS kaydının giriş/çıkış saatini düzenler.
 * UPDATE_PDKS tek seferde tek yönü güncellediği için yalnızca değişen
 * saatler gönderilir; çıkış saati boşaltılamaz (SP bunu desteklemiyor).
 */
export default function PdksDuzenleDialog({ open, onOpenChange, kayit }: Props) {
  const form = useForm<FormValues>({ defaultValues: { Giris: "", Cikis: "" } });
  const updateSaat = useUpdatePdksSaat();

  const ilkGiris = formatSaat(kayit?.Giris);
  const ilkCikis = formatSaat(kayit?.Cikis);

  useEffect(() => {
    if (!open) return;
    form.reset({ Giris: ilkGiris, Cikis: ilkCikis });
  }, [open, ilkGiris, ilkCikis, form]);

  const handleSubmit = form.handleSubmit(async (values) => {
    if (!kayit) return;

    const degisenler: { Yon: PdksYon; Saat: string }[] = [];
    if (values.Giris && values.Giris !== ilkGiris)
      degisenler.push({ Yon: "Giriş", Saat: values.Giris });
    if (values.Cikis && values.Cikis !== ilkCikis)
      degisenler.push({ Yon: "Çıkış", Saat: values.Cikis });

    if (!degisenler.length) {
      onOpenChange(false);
      return;
    }

    try {
      for (const degisen of degisenler) {
        await updateSaat.mutateAsync({
          IDSubePersonelSaat: String(kayit.IDSubePersonelSaat),
          ...degisen,
        });
      }
      toast.success("Saat bilgileri güncellendi");
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Saat güncellenemedi.",
      );
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>PDKS Kaydını Düzenle</DialogTitle>
          <DialogDescription>
            {kayit ? `${kayit.AdSoyad} · ${kayit.Tarih}` : ""}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput
              control={form.control}
              name="Giris"
              label="İlk Giriş"
              type="time"
            />
            <FormInput
              control={form.control}
              name="Cikis"
              label="Son Çıkış"
              type="time"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              appearance="outline"
              onClick={() => onOpenChange(false)}
            >
              Vazgeç
            </Button>
            <Button type="submit" disabled={updateSaat.isPending}>
              Kaydet
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
