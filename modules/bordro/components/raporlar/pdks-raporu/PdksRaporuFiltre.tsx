"use client";

import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { endOfMonth, format } from "date-fns";
import { Filter } from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/forms";
import { useAktifPersonelListesi } from "@/modules/bordro/hooks/use-personel";
import { PdksRaporFilters, PdksRaporIslem } from "@/modules/bordro/types/rapor";
import { AY_DATA } from "@/constants/data";

type FormValues = {
  /** "01".."12"; tarih aralığı seçilen ayın ilk ve son günü olur */
  Ay: string;
  IDBolum: string;
  IDSubePersonel: string;
  Islem: string;
};

type Props = {
  filters: PdksRaporFilters;
  bolumler: { IDBolum: string; BolumAdi: string }[];
  onChange: (next: PdksRaporFilters) => void;
  onReset: () => void;
};

// Select boş string değer kabul etmediği için "Tümü" ALL ile tutuluyor,
// API'ye "" olarak gidiyor.
const ISLEM_TUMU = "ALL";

// Konum dışı filtresi API'de yok; tüm kayıtlar çekilip client'ta
// KonumDisi === true olanlar gösteriliyor.
export const ISLEM_KONUM_DISI = "KONUMDISI";

/** Ayın ilk ve son günü (yyyy-MM-dd); ay "3" veya "03" olabilir */
export function ayAraligi(
  yil: string | number,
  ay: string | number,
): Pick<PdksRaporFilters, "Tarih1" | "Tarih2"> {
  const ilkGun = new Date(Number(yil), Number(ay) - 1, 1);
  return {
    Tarih1: format(ilkGun, "yyyy-MM-dd"),
    Tarih2: format(endOfMonth(ilkGun), "yyyy-MM-dd"),
  };
}

export const ISLEM_OPTIONS: { value: string; label: string }[] = [
  { value: ISLEM_TUMU, label: "Tümü" },
  { value: "GEÇGİRİŞ", label: "Geç Giriş Yapanlar" },
  { value: "GEÇÇIKIŞ", label: "Geç Çıkış Yapanlar" },
  { value: "MESAİ", label: "Mesai Yapanlar" },
  { value: "DEVAMSIZ", label: "Devamsızlık Yapanlar" },
  { value: "KONUMDISI", label: "Konum Dışı Kayıtlar" },
];

const toFormValues = (filters: PdksRaporFilters): FormValues => ({
  Ay: filters.Tarih1.slice(5, 7),
  IDBolum: String(filters.IDBolum || "0"),
  IDSubePersonel: String(filters.IDSubePersonel || "0"),
  Islem: filters.Islem || ISLEM_TUMU,
});

const PdksRaporuFiltre = ({ filters, bolumler, onChange, onReset }: Props) => {
  // Yıl filtrede seçilmez; oturumdaki dönemin yılı korunur
  const yil = filters.Tarih1.slice(0, 4);
  const { data: personelListesi = [] } = useAktifPersonelListesi();

  const form = useForm<FormValues>({ defaultValues: toFormValues(filters) });

  useEffect(() => {
    form.reset(toFormValues(filters));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useEffect(() => {
    const subscription = form.watch((values, { name }) => {
      if (!name) return;

      if (!values.Ay) return;

      onChange({
        ...ayAraligi(yil, values.Ay),
        IDBolum: values.IDBolum || "0",
        IDSubePersonel: values.IDSubePersonel || "0",
        Islem: (values.Islem === ISLEM_TUMU
          ? ""
          : values.Islem) as PdksRaporIslem,
      });
    });

    return () => subscription.unsubscribe();
  }, [form, onChange, yil]);

  const bolumOptions = useMemo(
    () => [{ IDBolum: "0", BolumAdi: "Tümü" }, ...bolumler],
    [bolumler],
  );

  const personelOptions = useMemo(
    () => [
      { value: "0", label: "Tümü" },
      ...personelListesi.map((p) => ({
        value: String(p.IDSubePersonel),
        label: String(p.AdSoyad ?? "").trim(),
      })),
    ],
    [personelListesi],
  );

  // Popover kapalıyken de aktif filtre sayısı butonda görünsün
  const [idBolum, idSubePersonel, islem] = useWatch({
    control: form.control,
    name: ["IDBolum", "IDSubePersonel", "Islem"],
  });
  const aktifFiltreSayisi =
    Number(Boolean(idBolum) && idBolum !== "0") +
    Number(Boolean(idSubePersonel) && idSubePersonel !== "0") +
    Number(Boolean(islem) && islem !== ISLEM_TUMU);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          appearance="outline"
        >
          <Filter className="size-4" />
          Filtre
          {aktifFiltreSayisi > 0 && (
            <span className="ml-0.5 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
              {aktifFiltreSayisi}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="min-w-96 space-y-4">
        <p className="text-sm font-semibold text-foreground">
          PDKS Raporu Filtrele
        </p>

        <div className="space-y-3">
          <FormSelect
            control={form.control}
            name="Ay"
            label={`Ay (${yil})`}
            options={[...AY_DATA]}
            valueKey="value"
            labelKey="label"
          />

          <FormSelect
            control={form.control}
            name="Islem"
            label="İşlem"
            options={ISLEM_OPTIONS}
            valueKey="value"
            labelKey="label"
          />

          <FormSelect
            control={form.control}
            name="IDBolum"
            label="Bölüm"
            options={bolumOptions}
            valueKey="IDBolum"
            labelKey="BolumAdi"
          />

          <FormSelect
            control={form.control}
            name="IDSubePersonel"
            label="Personel"
            options={personelOptions}
            valueKey="value"
            labelKey="label"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button
            type="button"
            variant="secondary"
            appearance="outline"
            size="sm"
            onClick={onReset}
          >
            Sıfırla
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default PdksRaporuFiltre;
