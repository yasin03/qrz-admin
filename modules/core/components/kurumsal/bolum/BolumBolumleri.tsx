"use client";

import { useState, type ReactNode } from "react";
import { Control, useFormState } from "react-hook-form";
import { Building2, Clock, MapPin, UserRound } from "lucide-react";

import { FormInput } from "@/components/forms";
import {
  SectionLayout,
  type SectionItem,
} from "@/components/customs/SectionLayout";
import { BolumForm } from "@/modules/core/schemas/kurumsal/bolum.schema";

// Her bölümün kapsadığı form alanları — menüde hata noktası göstermek için.
const SECTION_FIELDS = {
  temel: ["BolumAdi"],
  sorumlu: [],
  calismaSaatleri: [],
  lokasyon: [],
} as const satisfies Record<string, (keyof BolumForm)[]>;

type Props = {
  control: Control<BolumForm>;
  header: { title: string; subtitle?: string };
  formWrapper?: (children: ReactNode) => ReactNode;
  footer?: ReactNode;
  /** Modal için sabit yükseklik. */
  fixedHeight?: boolean;
};

// Henüz alanı olmayan bölümler için ortak boş durum.
const Yakinda = () => (
  <p className="text-muted-foreground text-sm">
    Bu bölüm için henüz alan tanımlanmadı.
  </p>
);

/**
 * Bölüm formu, soldan menülü bölümlerde. Bölüm düzenleme sayfası olmadığı
 * için aktif bölüm yerel state'te tutulur (BolumEkle modalı kullanır).
 */
export function BolumBolumleri({
  control,
  header,
  formWrapper,
  footer,
  fixedHeight,
}: Props) {
  const { errors } = useFormState({ control });
  const [active, setActive] = useState("temel");

  const hasError = (section: keyof typeof SECTION_FIELDS) =>
    (SECTION_FIELDS[section] as readonly (keyof BolumForm)[]).some((field) =>
      Boolean(errors[field]),
    );

  const items: SectionItem[] = [
    {
      key: "temel",
      label: "Bölüm Bilgileri",
      icon: Building2,
      title: "Bölüm Bilgileri",
      description: "Bölüm adı",
      hasError: hasError("temel"),
      content: (
        <div className="flex flex-col gap-2">
          <FormInput
            control={control}
            name="BolumAdi"
            label="Bölüm Adı"
            required
            placeholder="Bölüm adını giriniz"
          />
        </div>
      ),
    },
    {
      key: "sorumlu",
      label: "Sorumlu",
      icon: UserRound,
      title: "Sorumlu Bilgileri",
      content: <Yakinda />,
    },
    {
      key: "calismaSaatleri",
      label: "Çalışma Saatleri",
      icon: Clock,
      title: "Çalışma Saati Bilgileri",
      content: <Yakinda />,
    },
    {
      key: "lokasyon",
      label: "Lokasyon",
      icon: MapPin,
      title: "Lokasyon Bilgileri",
      content: <Yakinda />,
    },
  ];

  return (
    <SectionLayout
      header={header}
      groupLabel="BİLGİ ALANLARI"
      items={items}
      active={active}
      onChange={setActive}
      formWrapper={formWrapper}
      footer={footer}
      fixedHeight={fixedHeight}
    />
  );
}
