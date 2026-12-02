"use client";

import { useEffect, useMemo } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { FormInput, FormLabel, FormSelect, FormSubmitButton, FormSwitch } from "@/components/forms";
import { FormMultiSelect } from "@/components/forms/form-multi-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { HATIRLATMA_SECENEKLERI } from "@/modules/core/components/takvim/takvim-utils";
import { useKullaniciList } from "@/modules/core/hooks/use-kullanici";
import { useInsertCrmGorev, useUpdateCrmGorev } from "@/modules/crm/hooks/use-gorev";
import {
  GOREV_ONCELIK_SECENEKLERI,
  gorevFormVarsayilan,
  gorevFormdanParams,
} from "@/modules/crm/lib/gorev";
import { SECILMEDI, gorevSchema, type GorevForm } from "@/modules/crm/schemas/gorev.schema";
import type { CrmGorevRow, CrmProjeRow, DbId } from "@/modules/crm/types/gorev";
import { useUser } from "@/stores/auth-store";

import { GorevMaddeleri } from "./GorevMaddeleri";
import { GorevMesajKutusu } from "./GorevMesajKutusu";

/**
 * - yeni: seçili proje (varsa) hazır gelir; madde ve belge de eklenebilir.
 * - duzenle: maddeler ve belgeler drawer'dan yönetilir; durum ayrı değişir.
 */
export type GorevFormModu = { tip: "yeni"; IDCrmProje?: DbId | null } | { tip: "duzenle"; gorev: CrmGorevRow };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mod: GorevFormModu | null;
  projeler: CrmProjeRow[];
  /** Yeni görev kaydedilince (drawer'da açılır). */
  onKaydedildi?: (IDCrmGorev: DbId) => void;
};

const HATIRLATMA_OPTIONS = [{ value: SECILMEDI, label: "Hatırlatma yok" }, ...HATIRLATMA_SECENEKLERI];

/** Alanların altındaki açıklama metni — label sütununu atlayıp input hizasında. */
const ALT_NOT = "text-xs text-muted-foreground sm:pl-[calc(25%+0.75rem)]";

export function GorevFormDialog({ open, onOpenChange, mod, projeler, onKaydedildi }: Props) {
  const user = useUser();
  const benimID = user?.IDKullanici != null ? String(user.IDKullanici) : null;

  const insert = useInsertCrmGorev();
  const update = useUpdateCrmGorev();
  const isPending = insert.isPending || update.isPending;
  const kullanicilar = useKullaniciList(open);

  const form = useForm<GorevForm>({
    resolver: zodResolver(gorevSchema),
    defaultValues: gorevFormVarsayilan(),
  });
  const { control } = form;

  useEffect(() => {
    if (!open || !mod) return;
    form.reset(
      mod.tip === "yeni"
        ? gorevFormVarsayilan(null, { IDCrmProje: mod.IDCrmProje, benimID })
        : gorevFormVarsayilan(mod.gorev),
    );
  }, [open, mod, form, benimID]);

  // Tarih silinince saat ve "Ajandaya ekle" de temizlenir (yoksa kapalı
  // switch'in arkasında şema hatası kalırdı).
  useEffect(
    () =>
      form.subscribe({
        name: "SonTarih",
        formState: { values: true },
        callback: ({ values }) => {
          if (values.SonTarih) return;
          if (values.AjandayaEkle) form.setValue("AjandayaEkle", false);
          if (values.Saat) form.setValue("Saat", "");
        },
      }),
    [form],
  );

  const [sonTarih, ajandayaEkle, hatirlatma] = useWatch({
    control,
    name: ["SonTarih", "AjandayaEkle", "HatirlatmaDakika"],
  });

  const duzenlenen = mod?.tip === "duzenle" ? mod.gorev : null;

  // Arşivli projeye görev eklenmez; düzenlemede görevin mevcut projesi listede kalır.
  const projeOptions = useMemo(
    () =>
      projeler
        .filter((p) => p.Durum === 0 || String(p.IDCrmProje) === String(duzenlenen?.IDCrmProje))
        .map((p) => ({ value: String(p.IDCrmProje), label: p.ProjeAdi })),
    [projeler, duzenlenen],
  );

  const sorumluOptions = useMemo(() => {
    const list = (kullanicilar.data ?? [])
      .filter((k) => k.Durum !== false)
      .map((k) => ({ value: String(k.IDKullanici), label: k.Ad || k.KullaniciAdi }));
    // Ben ve görevin mevcut sorumluları listede yoksa (başka şirketten vb.) yine görünsün.
    const ekle = (value: string, label: string) => {
      if (!list.some((x) => x.value === value)) list.push({ value, label });
    };
    if (benimID) ekle(benimID, user?.Ad || "Ben");
    for (const s of duzenlenen?.SorumluListesi ?? []) ekle(String(s.IDKullanici), s.Ad ?? String(s.IDKullanici));
    return list.sort((a, b) => a.label.localeCompare(b.label, "tr"));
  }, [kullanicilar.data, benimID, user?.Ad, duzenlenen]);

  const onSubmit = async (v: GorevForm) => {
    if (!mod) return;
    const params = gorevFormdanParams(v);
    try {
      if (mod.tip === "yeni") {
        const { IDCrmGorev } = await insert.mutateAsync({
          ...params,
          Maddeler: v.Maddeler,
          Dosyalar: v.Dosyalar,
        });
        toast.success(params.AjandayaEkle ? "Görev eklendi, takvime de eklendi." : "Görev eklendi.");
        if (IDCrmGorev != null) onKaydedildi?.(IDCrmGorev);
      } else {
        await update.mutateAsync({ ...params, IDCrmGorev: mod.gorev.IDCrmGorev });
        toast.success("Görev güncellendi.");
      }
      onOpenChange(false);
    } catch (error) {
      toast.error((error as Error)?.message || "Görev kaydedilemedi.");
    }
  };

  const yeni = mod?.tip === "yeni";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{yeni ? "Yeni Görev" : "Görevi Düzenle"}</DialogTitle>
          <DialogDescription>
            {yeni ? "Görev seçtiğiniz projenin altına eklenir." : (duzenlenen?.Baslik ?? "")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <div className="flex flex-col divide-y">
            <div className="flex flex-col gap-4 pb-4">
              <FormSelect
                control={control}
                name="IDCrmProje"
                label="Proje"
                required
                options={projeOptions}
                placeholder="Proje seçin"
              />
              <FormInput
                control={control}
                name="Baslik"
                label="Başlık"
                required
                maxLength={250}
                placeholder="Örn. Yeni izin tipi ekleme"
              />
              <FormLabel label="Açıklama">
                <Controller
                  control={control}
                  name="Aciklama"
                  render={({ field, fieldState }) => (
                    <div className="w-full space-y-1">
                      <Controller
                        control={control}
                        name="Dosyalar"
                        render={({ field: dosyalar }) => (
                          <GorevMesajKutusu
                            value={field.value}
                            onChange={field.onChange}
                            dosyalar={dosyalar.value}
                            onDosyalarChange={dosyalar.onChange}
                            dosyaEklenebilir={yeni}
                            invalid={!!fieldState.error}
                            rows={4}
                            placeholder="Ne yapılacak? Ayrıntılar, notlar..."
                          />
                        )}
                      />
                      {fieldState.error && <p className="text-xs text-destructive">{fieldState.error.message}</p>}
                    </div>
                  )}
                />
              </FormLabel>
              {!yeni && <p className={ALT_NOT}>Belgeler görev detayındaki &quot;Belgeler&quot; bölümünden eklenir.</p>}
              <FormSelect control={control} name="Oncelik" label="Öncelik" options={GOREV_ONCELIK_SECENEKLERI} />
              <FormMultiSelect
                control={control}
                name="Sorumlular"
                label="Sorumlular"
                required
                options={sorumluOptions}
                placeholder="Kullanıcı seçin"
                searchPlaceholder="Kullanıcı ara..."
              />
              <FormLabel label="Son Tarih">
                <FormInput control={control} name="SonTarih" type="date" />
                <FormInput control={control} name="Saat" type="time" disabled={!sonTarih} />
              </FormLabel>
              <p className={ALT_NOT}>Saat boş bırakılırsa görev o gün boyunca geçerlidir.</p>
            </div>

            <div className="flex flex-col gap-4 py-4">
              <FormSwitch control={control} name="AjandayaEkle" label="Ajandaya ekle" disabled={!sonTarih} />
              {ajandayaEkle && sonTarih && (
                <>
                  <FormLabel label="Hatırlatma ve E-posta">
                    <FormSwitch
                      control={control}
                      name="HatirlatmaEposta"
                      disabled={hatirlatma === SECILMEDI}
                      className="w-auto flex-none! self-center p-0"
                    />
                    <FormSelect control={control} name="HatirlatmaDakika" options={HATIRLATMA_OPTIONS} />
                  </FormLabel>
                  <p className={ALT_NOT}>
                    Görev son tarihinde takvime düşer; sorumlular katılımcı olarak eklenir. Saatsiz görev tüm gün
                    etkinliği olur.
                  </p>
                </>
              )}
              {!sonTarih && <p className={ALT_NOT}>Ajandaya eklemek için son tarih seçin.</p>}
            </div>

            {yeni && (
              <div className="flex flex-col gap-2 pt-4">
                <p className="text-sm font-medium">Alt maddeler</p>
                <Controller
                  control={control}
                  name="Maddeler"
                  render={({ field }) => <GorevMaddeleri maddeler={field.value} onChange={field.onChange} />}
                />
              </div>
            )}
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
