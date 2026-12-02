"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { FormInput, FormLabel, FormSubmitButton } from "@/components/forms";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AjandaRenkSecici } from "@/modules/core/components/takvim/AjandaRenkSecici";
import { useInsertCrmProje, useUpdateCrmProje } from "@/modules/crm/hooks/use-gorev";
import { projeFormVarsayilan, projeFormdanParams } from "@/modules/crm/lib/gorev";
import { projeSchema, type ProjeForm } from "@/modules/crm/schemas/gorev.schema";
import type { CrmProjeRow, DbId } from "@/modules/crm/types/gorev";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Verilirse düzenleme. */
  proje?: CrmProjeRow | null;
  /** Yeni proje kaydedilince (seçili proje yapılır). */
  onKaydedildi?: (IDCrmProje: DbId) => void;
};

/** Proje (grup) ekle / düzenle: ad, açıklama, renk. */
export function ProjeFormDialog({ open, onOpenChange, proje, onKaydedildi }: Props) {
  const insert = useInsertCrmProje();
  const update = useUpdateCrmProje();
  const isPending = insert.isPending || update.isPending;

  const form = useForm<ProjeForm>({
    resolver: zodResolver(projeSchema),
    defaultValues: projeFormVarsayilan(),
  });
  const { control } = form;

  useEffect(() => {
    if (open) form.reset(projeFormVarsayilan(proje));
  }, [open, proje, form]);

  const onSubmit = async (v: ProjeForm) => {
    const params = projeFormdanParams(v);
    try {
      if (proje) {
        await update.mutateAsync({ ...params, IDCrmProje: proje.IDCrmProje });
        toast.success("Proje güncellendi.");
      } else {
        const { IDCrmProje } = await insert.mutateAsync(params);
        toast.success("Proje eklendi.");
        if (IDCrmProje != null) onKaydedildi?.(IDCrmProje);
      }
      onOpenChange(false);
    } catch (error) {
      toast.error((error as Error)?.message || "Proje kaydedilemedi.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{proje ? "Projeyi Düzenle" : "Yeni Proje"}</DialogTitle>
          <DialogDescription>Görevler projelerin altında gruplanır (ör. Bordro, CRM).</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="flex flex-col gap-4">
            <FormInput control={control} name="Ad" label="Proje Adı" required maxLength={100} placeholder="Örn. Bordro" />
            <FormInput
              control={control}
              name="Aciklama"
              label="Açıklama"
              type="textarea"
              rows={3}
              maxLength={1000}
            />
            <FormLabel label="Renk">
              <Controller
                control={control}
                name="Renk"
                render={({ field }) => (
                  <AjandaRenkSecici value={field.value} onChange={field.onChange} temizlenebilir />
                )}
              />
            </FormLabel>
          </div>

          <DialogFooter>
            <Button type="button" appearance="outline" onClick={() => onOpenChange(false)}>
              İptal
            </Button>
            <FormSubmitButton loading={isPending} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
