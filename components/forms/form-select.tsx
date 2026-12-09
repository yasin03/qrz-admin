"use client";

import { Controller, Control, FieldPath, FieldValues } from "react-hook-form";

import { cn } from "@/lib/utils";
import { Field } from "@/components/ui/field";
import { Label } from "@/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type FormSelectProps<T extends FieldValues> = {
  control: Control<T>;
  name: FieldPath<T>;
  /** Boş bırakılırsa (veya hiç verilmezse) hiç label alanı render edilmez — vertical fark etmeksizin tam genişlik. */
  label?: string;
  required?: boolean;
  placeholder?: string;
  options: readonly any[];
  disabled?: boolean;
  valueType?: "string" | "boolean" | "number";
  /** options'taki her öğeden "değer" olarak okunacak alan adı. Örn: "IlKodu", "IDSirket". Varsayılan: "value" */
  valueKey?: string;
  /** options'taki her öğeden "görünen metin" olarak okunacak alan adı. Örn: "SirketAdi". Varsayılan: "label" */
  labelKey?: string;
  /**
   * true verilirse label ve select yan yana render edilir (label ~%25,
   * select ~%75). Varsayılan false: label üstte, select altta.
   */
  vertical?: boolean;
  className?: string;
  /** SelectTrigger'a eklenen sınıflar (ör. yükseklik). */
  triggerClassName?: string;
  /**
   * true verilirse hiçbir şey render edilmez. Alan forma kayıtlı kalır,
   * değeri korunur — sadece görünmez (örn. başka bir alana bağlı koşullu
   * gösterim: hidden={!ozurluDurumu}).
   */
  hidden?: boolean;
  /**
   * Kullanıcı seçim yapınca (form değeri güncellendikten sonra) çağrılır.
   * form.reset ile gelen değerlerde çağrılmaz; bağlı alanı sadece kullanıcı
   * değiştirdiğinde ayarlamak için (ör. para birimi TL'ye dönünce kur = 1).
   */
  onValueChange?: (value: string) => void;
};

export function FormSelect<T extends FieldValues>({
  control,
  name,
  label,
  required,
  placeholder,
  options,
  disabled,
  valueType = "string",
  valueKey = "value",
  labelKey = "label",
  vertical = true,
  className,
  triggerClassName,
  hidden,
  onValueChange,
}: FormSelectProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        if (hidden) return <></>;

        const hasLabel = Boolean(label);

        const selectValue =
          field.value === undefined || field.value === null
            ? ""
            : String(field.value);

        const selectedLabel = options.find(
          (item) => String(item[valueKey]) === selectValue,
        )?.[labelKey];

        const handleValueChange = (value: string) => {
          // Radix Select, mevcut değer henüz options'ta yokken (örn. liste
          // API'den gelmeden önce form.reset ile değer set edildiğinde)
          // onValueChange("") tetikleyip değeri siliyor. Hiçbir option'ın
          // değeri "" olamayacağı için bunu yok sayıyoruz.
          if (value === "") return;
          if (valueType === "boolean") field.onChange(value === "true");
          else if (valueType === "number") field.onChange(Number(value));
          else field.onChange(value);
          onValueChange?.(value);
        };

        const select = (
          <Select
            value={selectValue}
            onValueChange={handleValueChange}
            disabled={disabled}
          >
            {/* Uzun metinler (örn. şirket adları) trigger'ı genişletip
                dialog dışına taşırmasın: tek satıra sığmazsa en fazla 2
                satıra kayar, fazlası "…" ile kesilir; tam ad title'da ve
                açılan listede görünür. Kayabilmesi, üst grid/flex'lerin de
                daralabilmesini sağlıyor (nowrap metin onları da genişletiyordu). */}
            <SelectTrigger
              className={cn(
                "h-auto! min-h-8 w-full min-w-0 py-1.5 text-left whitespace-normal",
                triggerClassName,
              )}
              title={selectedLabel}
            >
              <SelectValue
                placeholder={placeholder}
                className="line-clamp-2! min-w-0 wrap:anywhere"
              />
            </SelectTrigger>

            {/* item-aligned modu uzun listelerde (örn. SGK belge türü)
                ekranı kaplıyordu; trigger altında, trigger genişliğinde ve
                sınırlı yükseklikte açılıp uzun metinleri alt satıra alıyoruz. */}
            <SelectContent
              position="popper"
              className="max-h-[min(20rem,var(--radix-select-content-available-height))] w-(--radix-select-trigger-width) max-w-[calc(100vw-2rem)]"
            >
              {options.map((item) => {
                const itemValue = String(item[valueKey]);
                const itemLabel = item[labelKey];
                return (
                  <SelectItem
                    key={itemValue}
                    value={itemValue}
                    className="min-h-8 whitespace-normal wrap-anywhere"
                  >
                    <span>{itemLabel}</span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        );

        const errorMessage = fieldState.error && (
          <p
            className={cn(
              "text-sm text-destructive",
              hasLabel && vertical && "ml-[calc(25%+0.75rem)]",
            )}
          >
            {fieldState.error.message}
          </p>
        );

        // Label verilmediyse (FormLabel/FormGroup içinde tek başlık altında
        // birden fazla select kullanılıyorsa) hiç label alanı ayırma.
        if (!hasLabel) {
          return (
            <Field className={className}>
              {select}
              {errorMessage}
            </Field>
          );
        }

        const labelNode = (
          <Label className={cn(vertical && "w-1/4 shrink-0")}>
            {label}
            {required && <span className="ml-1 text-destructive">*</span>}
          </Label>
        );

        if (vertical) {
          return (
            <Field className={className}>
              <div className="flex items-center gap-3">
                {labelNode}
                <div className="min-w-0 flex-1">{select}</div>
              </div>
              {errorMessage}
            </Field>
          );
        }

        return (
          <Field className={className}>
            {labelNode}
            {select}
            {errorMessage}
          </Field>
        );
      }}
    />
  );
}
