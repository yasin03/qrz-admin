"use client";

import {
  Control,
  UseFormSetValue,
  useFormState,
  useWatch,
} from "react-hook-form";

import { FormInput, FormSelect, FormSwitch } from "@/components/forms";
import { SirketForm } from "@/modules/core/schemas/kurumsal/sirket.schema";
import {
  useIlceler,
  useIller,
  useVergiDaireleri,
} from "@/modules/core/hooks/use-il-ilce-vergi-data";
import { useEffect, useRef, type ReactNode } from "react";
import {
  Building2,
  FileText,
  Phone,
  Zap,
} from "lucide-react";
import {
  SectionLayout,
  type SectionItem,
} from "@/components/customs/SectionLayout";
import { FormLabel } from "@/components/forms/form-label";

export const SIRKET_TIP_OPTIONS = [
  // DB bu alanı Türkçe karakter olmadan tutuyor ("SAHIS"), değerler de öyle.
  { label: "Şahıs", value: "SAHIS" },
  { label: "Şirket", value: "SIRKET" },
];
export const MULKIYET_OPTIONS = [
  { label: "Kendi Mülkü", value: "1" },
  { label: "Kiralık", value: "2" },
];

// Her akordiyon bölümünün hangi form alanlarını kapsadığı — başlıkta hata
// noktası göstermek için kullanılıyor.
const SECTION_FIELDS = {
  temel: [
    "SirketTip",
    "SirketAdi",
    "YetkiliKisi",
    "MulkiyetTuru",
    "Ulke",
    "IlKodu",
    "IlceKodu",
    "VergiDairesi",
    "VergiNo",
    "Durum",
    "Adi",
    "Soyadi",
    "TcKimlikNo",
  ],
  adres: [
    "SirketAdresi",
    "PostaKodu",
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
    "MersisNumarasi",
    "TicaretSicilMudurluk",
    "IsyeriFaaliyetKodu",
    "IskurSubesi",
    "IskurNumarasi",
    "IsyeriAcilisTarihi",
    "IsyeriKapanisTarihi",
  ],
  servis: ["ServisPassword", "ServisAktif"],
} as const satisfies Record<string, (keyof SirketForm)[]>;

type Props = {
  control: Control<SirketForm>;
  setValue: UseFormSetValue<SirketForm>;
  header: { title: string; subtitle?: string };
  active: string;
  onChange: (key: string) => void;
  /** Form dışı ek bölümler (ör. Şubeler listesi). */
  extraItems?: SectionItem[];
  formWrapper?: (children: ReactNode) => ReactNode;
  footer?: ReactNode;
  /** Modal için sabit yükseklik. */
  fixedHeight?: boolean;
};

/** Formla ilgili bölüm anahtarları; hatalı ilk bölüme geçmek için kullanılır. */
export const SIRKET_FORM_BOLUMLERI = Object.keys(SECTION_FIELDS);

/**
 * Şirket formunun alanları, soldan menülü bölümlerde. Hem SirketEkle
 * (ekleme modalı) hem /kurumsal/sirketler/[idSirket] (detay sayfası)
 * bunu kullanır. Tek yerden değişiklik, ikisine de yansır.
 */
export function SirketBolumleri({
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

  // İl değişince, önceki ile ait seçili ilçe geçersiz kalabileceği için
  // temizliyoruz. Önceki il boşken (ilk render ya da düzenleme modunda
  // form.reset ile verinin ilk dolması) temizlemiyoruz — yoksa kayıtlı
  // ilçe, form dolar dolmaz siliniyordu.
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
      label: "Genel Bilgiler",
      icon: Building2,
      title: "Şirket Genel Bilgileri",
      description: "Ünvan, vergi ve konum bilgileri",
      hasError: hasError("temel"),
      content: alanlar(
        <>
      <FormSelect
        control={control}
        name="SirketTip"
        label="Şirket Tipi"
        options={SIRKET_TIP_OPTIONS}
      />
      <FormInput
        control={control}
        name="SirketAdi"
        label="Şirket Adı"
        required
        placeholder="Şirket adını giriniz"
      />
      <FormInput
        control={control}
        name="YetkiliKisi"
        label="Yetkili Kişi"
        placeholder="Yetkili kişi"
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
        required
        placeholder="Vergi no"
        format="vergino"
      />

      <FormLabel label="Ad Soyad">
        <FormInput
          control={control}
          name="Adi"
          placeholder="Adı"
          label=""
        />
        <FormInput
          control={control}
          name="Soyadi"
          placeholder="Soyadı"
          label=""
        />
      </FormLabel>
      <FormInput
        control={control}
        name="TcKimlikNo"
        label="TC Kimlik No"
        format="tcno"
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
      description: "Telefon, e-posta ve adres bilgileri",
      hasError: hasError("adres"),
      content: alanlar(
        <>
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
      <FormInput
        control={control}
        name="Fax"
        label="Faks"
        placeholder="2xx xxx xx xx"
        format="tel"
      />
      <FormInput
        control={control}
        name="EpostaAdresi"
        label="E-posta"
        placeholder="ornek@sirket.com"
      />
      <FormInput control={control} name="WebAdresi" label="Web Adresi" />
      <FormInput
        control={control}
        name="SirketAdresi"
        label="Şirket Adresi"
        required
        className="sm:col-span-2"
      />
      <FormInput
        control={control}
        name="PostaKodu"
        label="Posta Kodu"
        format="number"
      />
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
        name="MersisNumarasi"
        label="Mersis No"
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
    {
      key: "servis",
      label: "Servis",
      icon: Zap,
      title: "Servis",
      description: "Servis şifresi ve durumu (opsiyonel)",
      hasError: hasError("servis"),
      content: alanlar(
        <>
      <FormInput
        control={control}
        name="ServisPassword"
        label="Servis Şifresi"
        type="password"
      />
      <FormSwitch
        control={control}
        name="ServisAktif"
        label="Servis Aktif"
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

/**
 * Doğrulama hatası olan ilk form bölümünün anahtarı; yoksa null.
 */
export function ilkHataliBolum(errors: Record<string, unknown>): string | null {
  for (const [bolum, alanlar] of Object.entries(SECTION_FIELDS)) {
    if ((alanlar as readonly string[]).some((a) => errors[a])) return bolum;
  }
  return null;
}
