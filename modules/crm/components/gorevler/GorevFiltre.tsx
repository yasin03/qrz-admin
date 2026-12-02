"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Filter } from "lucide-react";

import { FormCheckbox, FormSelect } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { GOREV_DURUM_SECENEKLERI, GOREV_ONCELIK_SECENEKLERI } from "@/modules/crm/lib/gorev";

/** Son tarih hızlı filtreleri. */
export type GorevSonTarihFiltresi = "" | "gecikmis" | "bugun" | "hafta" | "tarihsiz";

/** Boş değer → o alana göre filtrelenmez. Hepsi istemci tarafında uygulanır. */
export type GorevFiltreleri = {
  /** "0".."4" */
  Durum: string;
  /** "1".."3" */
  Oncelik: string;
  /** IDKullanici */
  Sorumlu: string;
  SonTarih: GorevSonTarihFiltresi;
  /** false → tamamlanan ve iptal edilenler gizlenir (Durum seçiliyse yok sayılır). */
  KapalilarDahil: boolean;
};

export const BOS_GOREV_FILTRELERI: GorevFiltreleri = {
  Durum: "",
  Oncelik: "",
  Sorumlu: "",
  SonTarih: "",
  KapalilarDahil: false,
};

type FormValues = { Durum: string; Oncelik: string; Sorumlu: string; SonTarih: string; KapalilarDahil: boolean };

const TUMU = { value: "ALL", label: "Tümü" };

const DURUM_OPTIONS = [TUMU, ...GOREV_DURUM_SECENEKLERI];
const ONCELIK_OPTIONS = [TUMU, ...GOREV_ONCELIK_SECENEKLERI];
const SON_TARIH_OPTIONS = [
  TUMU,
  { value: "gecikmis", label: "Gecikmiş" },
  { value: "bugun", label: "Bugün" },
  { value: "hafta", label: "Bu hafta (7 gün)" },
  { value: "tarihsiz", label: "Tarihsiz" },
];

const bosaCevir = (v: string | undefined) => (!v || v === "ALL" ? "" : v);

const formaCevir = (f: GorevFiltreleri): FormValues => ({
  Durum: f.Durum || "ALL",
  Oncelik: f.Oncelik || "ALL",
  Sorumlu: f.Sorumlu || "ALL",
  SonTarih: f.SonTarih || "ALL",
  KapalilarDahil: f.KapalilarDahil,
});

type Props = {
  filters: GorevFiltreleri;
  onChange: (next: GorevFiltreleri) => void;
  onReset: () => void;
  /** Sorumlu seçenekleri (listedeki görevlerin sorumlularından). */
  sorumlular: { value: string; label: string }[];
  /** Pano görünümünde durum filtresi ve "kapalılar dahil" anlamsız (sütunlar zaten durum). */
  pano?: boolean;
};

export function GorevFiltre({ filters, onChange, onReset, sorumlular, pano }: Props) {
  const initialFormValues = useMemo(() => formaCevir(filters), [filters]);
  const form = useForm<FormValues>({ defaultValues: initialFormValues });

  useEffect(() => {
    form.reset(initialFormValues);
  }, [form, initialFormValues]);

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values, name }) => {
          if (!name) return;
          onChange({
            Durum: bosaCevir(values.Durum),
            Oncelik: bosaCevir(values.Oncelik),
            Sorumlu: bosaCevir(values.Sorumlu),
            SonTarih: bosaCevir(values.SonTarih) as GorevSonTarihFiltresi,
            KapalilarDahil: !!values.KapalilarDahil,
          });
        },
      }),
    [form, onChange],
  );

  const handleReset = () => {
    form.reset(formaCevir(BOS_GOREV_FILTRELERI));
    onReset();
  };

  const activeCount = [
    !pano && filters.Durum,
    filters.Oncelik,
    filters.Sorumlu,
    filters.SonTarih,
    !pano && filters.KapalilarDahil,
  ].filter(Boolean).length;

  const sorumluOptions = useMemo(() => [TUMU, ...sorumlular], [sorumlular]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" appearance="outline">
          <Filter className="size-4" />
          Filtre
          {activeCount > 0 && (
            <span className="flex size-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 space-y-4">
        <p className="text-sm font-semibold text-foreground">Görev Filtrele</p>

        <div className="space-y-3">
          {!pano && <FormSelect control={form.control} name="Durum" label="Durum" options={DURUM_OPTIONS} />}
          <FormSelect control={form.control} name="Oncelik" label="Öncelik" options={ONCELIK_OPTIONS} />
          <FormSelect control={form.control} name="Sorumlu" label="Sorumlu" options={sorumluOptions} />
          <FormSelect control={form.control} name="SonTarih" label="Son Tarih" options={SON_TARIH_OPTIONS} />
          {!pano && (
            <FormCheckbox control={form.control} name="KapalilarDahil" label="Tamamlanan ve iptalleri göster" />
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button variant="secondary" appearance="outline" size="sm" onClick={handleReset}>
            Sıfırla
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
