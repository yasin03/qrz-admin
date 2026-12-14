"use client";

import { Control } from "react-hook-form";

import { FormInput, FormSwitch } from "@/components/forms";
import { CreateGrupForm } from "@/modules/core/schemas/kurumsal/grup.schema";

export const GRUP_FORM_VARSAYILAN: CreateGrupForm = {
  GurupAdi: "",
  YetkiliKisi: "",
  Tel: "",
  IsTel: "",
  Durum: true,
  SadeceSirketYetkisi: false,
};

type Props = {
  control: Control<CreateGrupForm>;
  /** Düzenlemede "Sadece şirket yetkisi" gizlenir: UPDATE_GRUP proc'u bu alanı desteklemiyor. */
  isEditMode?: boolean;
};

/** Grup formu alanları — GrupEkle modalı ve grup detay sayfası ortak kullanır. */
export function GrupFormFields({ control, isEditMode }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <FormInput
        control={control}
        name="GurupAdi"
        label="Grup Adı"
        required
        placeholder="Grup adını giriniz"
      />
      <FormInput
        control={control}
        name="YetkiliKisi"
        label="Yetkili Kişi"
        required
        placeholder="Yetkili kişi"
      />
      <FormInput
        control={control}
        name="Tel"
        label="Telefon"
        placeholder="5xx xxx xx xx"
        format="tel"
      />
      <FormInput
        control={control}
        name="IsTel"
        label="İş Telefonu"
        placeholder="xxx xxx xx xx"
        format="tel"
      />
      <FormSwitch control={control} name="Durum" label="Durum" />
      {!isEditMode && (
        <FormSwitch
          control={control}
          name="SadeceSirketYetkisi"
          label="Sadece şirket yetkisi"
        />
      )}
    </div>
  );
}
