"use client";

import {
  Control,
  UseFormSetValue,
  useFormState,
  useWatch,
} from "react-hook-form";

import { FormInput, FormSelect, FormSwitch } from "@/components/forms";
import { SubeForm } from "@/modules/core/schemas/kurumsal/sube.schema";
import {
  useIlceler,
  useIller,
  useVergiDaireleri,
} from "@/modules/core/hooks/use-il-ilce-vergi-data";
import { useEffect, useRef, type ReactNode } from "react";
import { Building2, FileText, Phone } from "lucide-react";
import {
  SectionLayout,
  type SectionItem,
} from "@/components/customs/SectionLayout";

// API'ye sayı kodu gider: 0 = seçilmedi, 1 = kendi mülkü, 2 = kiralık
const MULKIYET_OPTIONS = [
  { label: "Seçilmedi", value: "0" },
  { label: "Kendi Mülkü", value: "1" },
  { label: "Kiralık", value: "2" },
];

// Her akordiyon bölümünün hangi form alanlarını kapsadığı — başlıkta hata
// noktası göstermek için kullanılıyor.
const SECTION_FIELDS = {
  temel: [
    "SubeAdi",
    "SubeKodu",
    "YetkiliKisi",
    "MulkiyetTuru",
    "VergiDairesi",
    "VergiNo",
    "Durum",
  ],

  adres: [
    "SirketAdresi",
    "IlKodu",
    "IlceKodu",
    "AdresKodu",
    "Tel",
    "CepTel",
    "Fax",
    "EpostaAdresi",
    "WebAdresi",
  ],
  resmi: [
    "IsyeriSgkSicilNumarasi",
    "IsyeriSgkIsKoluKodu",
    "TicaretSicilNumarasi",
    "TicaretSicilMudurluk",
    "IsyeriFaaliyetKodu",
    "IskurSubesi",
    "IskurNumarasi",
    "IsyeriAcilisTarihi",
    "IsyeriKapanisTarihi",
  ],
} as const satisfies Record<string, (keyof SubeForm)[]>;

type Props = {
  control: Control<SubeForm>;
  setValue: UseFormSetValue<SubeForm>;
  header: { title: string; subtitle?: string };
  active: string;
  onChange: (key: string) => void;
  /** Form dışı ek bölümler (ör. Bağlı Bölümler listesi). */
  extraItems?: SectionItem[];
  formWrapper?: (children: ReactNode) => ReactNode;
  footer?: ReactNode;
  /** Modal için sabit yükseklik. */
  fixedHeight?: boolean;
};

/** Formla ilgili bölüm anahtarları. */
export const SUBE_FORM_BOLUMLERI = Object.keys(SECTION_FIELDS);

/** Doğrulama hatası olan ilk form bölümünün anahtarı; yoksa null. */
export function ilkHataliSubeBolumu(errors: Record<string, unknown>): string | null {
  for (const [bolum, alanlar] of Object.entries(SECTION_FIELDS)) {
    if ((alanlar as readonly string[]).some((a) => errors[a])) return bolum;
  }
  return null;
}

/**
 * Şube formunun alanları, soldan menülü bölümlerde — hem SubeEkle
 * (ekleme modalı) hem /kurumsal/subeler/[idSube] (detay sayfası) kullanır.
 */
export function SubeBolumleri({
  control,
  setValue,
  header,
  active,
  onChange,
  extraItems = [],
  formWrapper,
  footer,
  fixedHeight,
}: Props) {
  const { errors } = useFormState({ control });
  const selectedIlKodu = useWatch({ control, name: "IlKodu" });

  const hasError = (section: keyof typeof SECTION_FIELDS) =>
    SECTION_FIELDS[section].some((field) => Boolean(errors[field]));

  const { data: iller = [], isLoading: illerLoading } = useIller();
  const { data: ilceler = [], isLoading: ilcelerLoading } =
    useIlceler(selectedIlKodu);
  const { data: vergiDaireleri = [], isLoading: vergiDaireleriLoading } =
    useVergiDaireleri(selectedIlKodu);

  // İl değişince önceki ile ait ilçe geçersiz kalabilir; önceki il boşken
  // (form.reset ile ilk doluş) temizlenmez, yoksa kayıtlı ilçe siliniyordu.
  const previousIlKodu = useRef(selectedIlKodu);
  useEffect(() => {
    if (previousIlKodu.current && previousIlKodu.current !== selectedIlKodu) {
      setValue("IlceKodu", "", { shouldValidate: false });
    }
    previousIlKodu.current = selectedIlKodu;
  }, [selectedIlKodu, setValue]);

  const alanlar = (children: ReactNode) => (
    <div className="flex flex-col gap-2">{children}</div>
  );

  const items: SectionItem[] = [
    {
      key: "temel",
      label: "Şube Bilgileri",
      icon: Building2,
      title: "Şube Bilgileri",
      description: "Şube adı, vergi ve konum bilgileri",
      hasError: hasError("temel"),
      content: alanlar(
        <>
      <FormInput
        control={control}
        name="SubeAdi"
        label="Şube Adı"
        required
        placeholder="Şube adını giriniz"
      />
      <FormInput control={control} name="SubeKodu" label="Şube Kodu" />
      <FormInput
        control={control}
        name="YetkiliKisi"
        label="Yetkili Kişi"
      />
      <FormSelect
        control={control}
        name="MulkiyetTuru"
        label="Mülkiyet Türü"
        options={MULKIYET_OPTIONS}
      />
      <FormInput
        control={control}
        name="Ulke"
        label="Ülke"
        required
        readOnly
      />
      <FormSelect
        control={control}
        name="IlKodu"
        label="İl"
        disabled={illerLoading}
        placeholder={illerLoading ? "Yükleniyor..." : "İl seçin"}
        options={iller}
        valueKey="IlKodu"
        labelKey="IlAdi"
      />
      <FormSelect
        control={control}
        name="IlceKodu"
        label="İlçe"
        disabled={!selectedIlKodu || ilcelerLoading}
        placeholder={
          !selectedIlKodu
            ? "Önce il seçin"
            : ilcelerLoading
              ? "Yükleniyor..."
              : "İlçe seçin"
        }
        options={ilceler}
        valueKey="IlceKodu"
        labelKey="IlceAdi"
      />
      <FormSelect
        control={control}
        name="VergiDairesi"
        label="Vergi Dairesi"
        placeholder={
          vergiDaireleriLoading
            ? "Yükleniyor..."
            : selectedIlKodu
              ? "Vergi dairesi seçin"
              : "Önce il seçin (veya tüm daireler listelenir)"
        }
        disabled={vergiDaireleriLoading}
        options={vergiDaireleri}
        valueKey="IDVergiDairesi"
        labelKey="DaireAdi"
      />
      <FormInput
        control={control}
        name="VergiNo"
        label="Vergi No"
        format="vergino"
      />
      <FormSwitch control={control} name="Durum" label="Durum" />
        </>,
      ),
    },
    {
      key: "adres",
      label: "İletişim & Adres",
      icon: Phone,
      title: "İletişim ve Adres",
      description: "Adres, telefon ve e-posta bilgileri",
      hasError: hasError("adres"),
      content: alanlar(
        <>
      <FormInput
        control={control}
        name="SirketAdresi"
        label="Adres"
        required
        className="sm:col-span-2"
      />
      <FormInput
        control={control}
        name="Tel"
        label="Telefon"
        placeholder="2xx xxx xx xx"
        format="tel"
      />
      <FormInput
        control={control}
        name="CepTel"
        label="Cep Telefonu"
        placeholder="5xx xxx xx xx"
        format="tel"
      />
      <FormInput control={control} name="Fax" label="Faks" />
      <FormInput
        control={control}
        name="EpostaAdresi"
        label="E-posta"
        placeholder="ornek@sirket.com"
      />
      <FormInput control={control} name="WebAdresi" label="Web Adresi" />
      <FormInput
        control={control}
        name="AdresKodu"
        label="Adres Kodu"
        format="number"
      />
        </>,
      ),
    },
    {
      key: "resmi",
      label: "Sicil",
      icon: FileText,
      title: "Resmi Kayıtlar",
      description: "SGK, ticaret sicil ve İşkur bilgileri (opsiyonel)",
      hasError: hasError("resmi"),
      content: alanlar(
        <>
      <FormInput
        control={control}
        name="IsyeriSgkSicilNumarasi"
        label="İşyeri SGK Sicil No"
        maxLength={26}
        vertical
      />
      <FormInput
        control={control}
        name="IsyeriSgkIsKoluKodu"
        label="İşyeri SGK İş Kolu Kodu"
      />
      <FormInput
        control={control}
        name="TicaretSicilNumarasi"
        label="Ticaret Sicil No"
      />
      <FormInput
        control={control}
        name="TicaretSicilMudurluk"
        label="Ticaret Sicil Müdürlüğü"
      />
      <FormInput
        control={control}
        name="IsyeriFaaliyetKodu"
        label="İşyeri Faaliyet Kodu"
      />
      <FormInput
        control={control}
        name="IskurSubesi"
        label="İşkur Şubesi"
      />
      <FormInput
        control={control}
        name="IskurNumarasi"
        label="İşkur Numarası"
      />
      <FormInput
        control={control}
        name="IsyeriAcilisTarihi"
        label="İşyeri Açılış Tarihi"
        type="date"
        required
      />
      <FormInput
        control={control}
        name="IsyeriKapanisTarihi"
        label="İşyeri Kapanış Tarihi"
        type="date"
      />
        </>,
      ),
    },
    ...extraItems,
  ];

  return (
    <SectionLayout
      header={header}
      groupLabel="BİLGİ ALANLARI"
      items={items}
      active={active}
      onChange={onChange}
      formWrapper={formWrapper}
      footer={footer}
      fixedHeight={fixedHeight}
    />
  );
}
