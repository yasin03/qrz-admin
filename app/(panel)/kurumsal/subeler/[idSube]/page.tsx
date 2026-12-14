// app/(dashboard)/kurumsal/subeler/[idSube]/page.tsx
"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Network, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormSubmitButton } from "@/components/forms";

import { useBolumler, useSubeDetay, useUpdateSube } from "@/modules/core/hooks/use-kurumsal-data";
import { subeSchema, SubeForm } from "@/modules/core/schemas/kurumsal/sube.schema";
import {
  SUBE_FORM_BOLUMLERI,
  SubeBolumleri,
  ilkHataliSubeBolumu,
} from "@/modules/core/components/kurumsal/sube/SubeBolumleri";
import Bolum from "@/modules/core/components/kurumsal/bolum/Bolum";
import { useSectionParam } from "@/components/customs/SectionLayout";

// Bkz. SubeEkle.tsx — formda gösterilmeyen proc alanları için aynı varsayılanlar.
const ADVANCED_DEFAULTS = {
  SgkMudurlugu: "",
  IskurSifresi: "",
  BesBaslangicTarihi: "",
  BesKesintiOrani: 0,
  SifreKullaniciAdi: "",
  SifreKullaniciKodu: "",
  SifreSistem: "",
  SifreIsyeri: "",
  IsyeriTehlikeSinifi: "",
  TehlikeDerecesi: "",
  NaceKodu: "",
  NaceKoduAciklama: "",
  KodSektor: "",
  KodIsKolu: "",
  KodYSube: "",
  KodESube: "",
  KodSiraNo: "",
  KodIl: "",
  KodIlce: "",
  KodKontrolNo: "",
  KodAraci: "",
  IskurBaslangicTarihi: "",
  IskurBitisTarihi: "",
  Statu: "",
  TesvikVermeDurumu: 0,
  StopajDurum: 0,
  stIsyeriAdi: "",
  stAd: "",
  stSoyad: "",
  stVergiNo: "",
  stTcKimlikNo: "",
  stUcretTipi: "",
  stUcret: 0,
  stAdresKodu: "",
  Cizelge15: "",
  MuhasebeBirimKodu: "",
  MuhasebeBirimAdi: "",
  KurumKodu: "",
  KurumAdi: "",
  SinifKodu: "",
  DuzenleyenAdSoyad: "",
  DuzenleyenUnvan: "",
  GerceklestirenAdSoyad: "",
  GerceklestirenUnvan: "",
  IsyeriSubeKodu: "",
  IsyeriTuru: "",
  BankaKurumKodu: "",
  BankaSubeKodu: "",
  BankaHesapNo: "",
  BankaIbanNo: "",
  IDBanka: "",
};

const DEFAULT_VALUES: SubeForm = {
  SubeAdi: "",
  SubeKodu: "",
  YetkiliKisi: "",
  TcKimlikNo: "",
  Tel: "",
  CepTel: "",
  Fax: "",
  EpostaAdresi: "",
  WebAdresi: "",
  SirketAdresi: "",
  Ulke: "Türkiye",
  IlKodu: "",
  IlceKodu: "",
  VergiDairesi: "",
  VergiNo: "",
  IsyeriSgkSicilNumarasi: "",
  IsyeriSgkIsKoluKodu: "",
  TicaretSicilNumarasi: "",
  IskurSubesi: "",
  IskurNumarasi: "",
  IsyeriAcilisTarihi: "",
  IsyeriKapanisTarihi: "",
  Durum: true,
  MulkiyetTuru: "0",
  TicaretSicilMudurluk: "",
  IsyeriFaaliyetKodu: "",
  AdresKodu: "",
};

function SubeDetay() {
  const params = useParams<{ idSube: string }>();
  const router = useRouter();
  const idSube = Number(params.idSube);

  const { data: sube, isLoading, isError } = useSubeDetay(idSube);
  const { mutateAsync: updateSube, isPending } = useUpdateSube();

  const { data: bolumler = [] } = useBolumler(idSube);
  const [active, setActive] = useSectionParam(
    [...SUBE_FORM_BOLUMLERI, "bolumler"],
    "temel",
  );

  const form = useForm<SubeForm>({
    resolver: zodResolver(subeSchema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    if (!sube) return;

    form.reset({
      SubeAdi: sube.SubeAdi,
      SubeKodu: sube.SubeKodu ?? "",
      YetkiliKisi: sube.YetkiliKisi ?? "",
      TcKimlikNo: sube.TcKimlikNo ?? "",
      Tel: sube.Tel ?? "",
      CepTel: sube.CepTel ?? "",
      Fax: sube.Fax ?? "",
      EpostaAdresi: sube.EpostaAdresi ?? "",
      WebAdresi: sube.WebAdresi ?? "",
      SirketAdresi: sube.SirketAdresi ?? "",
      Ulke : sube.Ulke ?? "Türkiye",
      IlKodu: sube.IlKodu ?? "",
      IlceKodu: sube.IlceKodu ?? "",
      VergiDairesi: sube.VergiDairesi ?? "",
      VergiNo: sube.VergiNo ?? "",
      IsyeriSgkSicilNumarasi: sube.IsyeriSgkSicilNumarasi ?? "",
      IsyeriSgkIsKoluKodu: sube.IsyeriSgkIsKoluKodu ?? "",
      TicaretSicilNumarasi: sube.TicaretSicilNumarasi ?? "",
      IskurSubesi: sube.IskurSubesi ?? "",
      IskurNumarasi: sube.IskurNumarasi ?? "",
      IsyeriAcilisTarihi: sube.IsyeriAcilisTarihi?.slice(0, 10) ?? "",
      IsyeriKapanisTarihi: sube.IsyeriKapanisTarihi?.slice(0, 10) ?? "",
      Durum: sube.Durum === 1,
      MulkiyetTuru: sube.MulkiyetTuru ? String(sube.MulkiyetTuru) : "0",
      TicaretSicilMudurluk: sube.TicaretSicilMudurluk ?? "",
      IsyeriFaaliyetKodu: sube.IsyeriFaaliyetKodu ?? "",
      AdresKodu: sube.AdresKodu ?? "",
    });
  }, [sube, form]);

  const onSubmit = async (values: SubeForm) => {
    if (!sube) return;

    try {
      await updateSube({
        IDSube: sube.IDSube,
        IDSirket: sube.IDSirket,
        ...ADVANCED_DEFAULTS,
        ...values,
        Durum: values.Durum ? 1 : 0,
      });
      toast.success("Şube başarıyla güncellendi.");
    } catch (error: any) {
      toast.error(error?.message || "Şube güncellenemedi.");
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (isError || !sube) {
    return (
      <div className="space-y-4">
        <Button
          variant="secondary"
          appearance="ghost"
          size="sm"
          onClick={() => router.back()}
        >
          <ArrowLeft className="size-4" />
          Geri
        </Button>
        <p className="text-sm text-destructive">Şube bulunamadı.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Button
          variant="secondary"
          appearance="ghost"
          size="icon"
          onClick={() => router.back()}
          aria-label="Geri dön"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Şube Yönetim Sayfası</h1>
          <p className="text-sm text-muted-foreground">{sube.SubeAdi}</p>
        </div>
      </div>

      <SubeBolumleri
        control={form.control}
        setValue={form.setValue}
        header={{
          title: sube.SubeAdi,
          subtitle: `Bağlı Bölüm (${bolumler.length})`,
        }}
        active={active}
        onChange={setActive}
        formWrapper={(children) => (
          <form
            onSubmit={form.handleSubmit(onSubmit, (errors) => {
              const bolum = ilkHataliSubeBolumu(errors);
              if (bolum) setActive(bolum);
            })}
          >
            {children}
          </form>
        )}
        footer={
          <FormSubmitButton loading={isPending}>
            <Save className="size-4" />
            Kaydet
          </FormSubmitButton>
        }
        extraItems={[
          {
            key: "bolumler",
            label: "Bağlı Bölümler",
            icon: Network,
            badge: bolumler.length,
            title: "Bağlı Bölümler",
            description: "Şubeye bağlı bölümler",
            formless: true,
            content: <Bolum idSube={idSube} />,
          },
        ]}
      />
    </div>
  );
}

export default function SubeDetayPage() {
  // useSectionParam useSearchParams kullandığı için Suspense gerekir.
  return (
    <Suspense fallback={null}>
      <SubeDetay />
    </Suspense>
  );
}
