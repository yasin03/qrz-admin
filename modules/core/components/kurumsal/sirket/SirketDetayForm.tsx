"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";

import { FormSubmitButton } from "@/components/forms";
import { useSirketDetay, useSubeler, useUpdateSirket } from "@/modules/core/hooks/use-kurumsal-data";
import { sirketSchema, SirketForm } from "@/modules/core/schemas/kurumsal/sirket.schema";
import { Network } from "lucide-react";
import Sube from "@/modules/core/components/kurumsal/sube/Sube";
import { useSectionParam } from "@/components/customs/SectionLayout";
import {
  SIRKET_FORM_BOLUMLERI,
  SirketBolumleri,
  ilkHataliBolum,
} from "./SirketBolumleri";

const DEFAULT_VALUES: SirketForm = {
  SirketAdi: "",
  YetkiliKisi: "",
  Adi: "",
  Soyadi: "",
  TcKimlikNo: "",
  VergiDairesi: "",
  VergiNo: "",
  Tel: "",
  CepTel: "",
  Fax: "",
  EpostaAdresi: "",
  WebAdresi: "",
  SirketAdresi: "",
  Ulke: "Türkiye",
  IlKodu: "",
  IlceKodu: "",
  PostaKodu: "",
  IsyeriSgkSicilNumarasi: "",
  IsyeriSgkIsKoluKodu: "",
  TicaretSicilNumarasi: "",
  MersisNumarasi: "",
  IskurSubesi: "",
  IskurNumarasi: "",
  IsyeriAcilisTarihi: "",
  IsyeriKapanisTarihi: "",
  Durum: true,
  MulkiyetTuru: "",
  TicaretSicilMudurluk: "",
  IsyeriFaaliyetKodu: "",
  AdresKodu: "",
  SirketTip: "",
  ServisPassword: "",
  ServisAktif: false,
};

type SirketDetayFormProps = {
  idSirket: number;
};

// Şirket bilgilerini getirip düzenleme formunu gösterir. Hem
// /kurumsal/sirketler/[idSirket] hem de Ayarlar > Kurumsal Yönetim >
// Şirket Bilgileri sayfasında kullanılıyor.
export function SirketDetayForm({ idSirket }: SirketDetayFormProps) {
  const { data: sirket, isLoading, isError } = useSirketDetay(idSirket);
  const { mutateAsync: updateSirket, isPending } = useUpdateSirket();
  // Detay SP'si SubeSayisi döndürmüyor (hep 0 geliyordu); gerçek sayı şube listesinden.
  const { data: subeler = [] } = useSubeler(idSirket);

  const form = useForm<SirketForm>({
    resolver: zodResolver(sirketSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const [active, setActive] = useSectionParam(
    [...SIRKET_FORM_BOLUMLERI, "subeler"],
    "temel",
  );

  // Kaydetmede hata varsa kullanıcıyı hatalı bölüme götür; yoksa hata
  // gizli bir panelde kalır ve "bir şey olmuyor" gibi görünür.
  const onInvalid = (errors: Record<string, unknown>) => {
    const bolum = ilkHataliBolum(errors);
    if (bolum) setActive(bolum);
  };

  // Veri gelince (veya idSirket değişince) formu doldur.
  useEffect(() => {
    if (!sirket) return;

    form.reset({
      SirketAdi: sirket.SirketAdi,
      YetkiliKisi: sirket.YetkiliKisi ?? "",
      Adi: sirket.Adi ?? "",
      Soyadi: sirket.Soyadi ?? "",
      TcKimlikNo: sirket.TcKimlikNo ?? "",
      VergiDairesi: String(sirket.VergiDairesi ?? ""),
      VergiNo: sirket.VergiNo ?? "",
      Tel: sirket.Tel ?? "",
      CepTel: sirket.CepTel ?? "",
      Fax: sirket.Fax ?? "",
      EpostaAdresi: sirket.EpostaAdresi ?? "",
      WebAdresi: sirket.WebAdresi ?? "",
      SirketAdresi: sirket.SirketAdresi ?? "",
      Ulke: sirket.Ulke ?? "Türkiye",
      IlKodu: String(sirket.IlKodu ?? ""),
      IlceKodu: String(sirket.IlceKodu ?? ""),
      PostaKodu: sirket.PostaKodu ?? "",
      IsyeriSgkSicilNumarasi: sirket.IsyeriSgkSicilNumarasi ?? "",
      IsyeriSgkIsKoluKodu: sirket.IsyeriSgkIsKoluKodu ?? "",
      TicaretSicilNumarasi: sirket.TicaretSicilNumarasi ?? "",
      MersisNumarasi: sirket.MersisNumarasi ?? "",
      IskurSubesi: sirket.IskurSubesi ?? "",
      IskurNumarasi: sirket.IskurNumarasi ?? "",
      IsyeriAcilisTarihi: sirket.IsyeriAcilisTarihi?.slice(0, 10) ?? "",
      IsyeriKapanisTarihi: sirket.IsyeriKapanisTarihi?.slice(0, 10) ?? "",
      Durum: Boolean(sirket.Durum),
      MulkiyetTuru: String(sirket.MulkiyetTuru ?? ""),
      TicaretSicilMudurluk: sirket.TicaretSicilMudurluk ?? "",
      IsyeriFaaliyetKodu: sirket.IsyeriFaaliyetKodu ?? "",
      AdresKodu: sirket.AdresKodu ?? "",
      SirketTip: String(sirket.SirketTip ?? ""),
      ServisPassword: sirket.ServisPassword ?? "",
      ServisAktif: Boolean(sirket.ServisAktif),
    });
  }, [sirket, form]);

  const onSubmit = async (values: SirketForm) => {
    if (!sirket) return;

    try {
      await updateSirket({
        IDSirket: sirket.IDSirket,
        IDGurup: sirket.IDGurup,
        ...values,
        Durum: values.Durum ? 1 : 0,
        ServisAktif: values.ServisAktif ? 1 : 0,
      });
      toast.success("Şirket başarıyla güncellendi.");
    } catch (error) {
      toast.error((error as { message?: string })?.message || "Şirket güncellenemedi.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (isError || !sirket) {
    return <p className="text-sm text-destructive">Şirket bulunamadı.</p>;
  }

  return (
    <SirketBolumleri
      header={{
        title: sirket.SirketAdi,
        subtitle: `Bağlı Şube (${subeler.length})`,
      }}
      active={active}
      onChange={setActive}
      formWrapper={(children) => (
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)}>
          {children}
        </form>
      )}
      footer={
        <FormSubmitButton loading={isPending}>
          <Save className="size-4" />
          Kaydet
        </FormSubmitButton>
      }
      control={form.control}
      setValue={form.setValue}
      extraItems={[
        {
          key: "subeler",
          label: "Şubeler",
          icon: Network,
          badge: subeler.length,
          title: "Şubeler",
          description: "Şirkete bağlı şubeler",
          formless: true,
          content: <Sube idSirket={idSirket} />,
        },
      ]}
    />
  );
}
