import { useEffect, useMemo, useState } from "react";
import { Control, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FormInput, FormSwitch } from "@/components/forms";
import {
  useCreateKullanici,
  useKullaniciList,
  useUpdateKullanici,
} from "@/modules/core/hooks/use-kullanici";
import { SelectKullaniciResponseType } from "@/modules/core/types/kullanici";
import KullaniciYetkileri from "./KullaniciYetkileri";
import { Stepper } from "@/components/ui/stepper";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

const FORM_ID = "kullanici-form";

const onlyDigits = (value: string) => value.replace(/\D/g, "");

// FormInput'un "tel" formatıyla aynı gruplama: "555 444 22 33"
const formatTel = (value: string | null | undefined) => {
  let digits = onlyDigits(value ?? "");
  if (digits.startsWith("0")) digits = digits.slice(1);
  return [
    digits.slice(0, 3),
    digits.slice(3, 6),
    digits.slice(6, 8),
    digits.slice(8, 10),
  ]
    .filter(Boolean)
    .join(" ");
};

const createSchema = (isEditMode: boolean) =>
  z
    .object({
      KullaniciAdi: z.string().trim().min(1, "Kullanıcı adı zorunludur"),
      Ad: z.string().trim().min(1, "Ad zorunludur"),
      Sifre: z.string(),
      SifreTekrar: z.string(),
      Tel: z
        .string()
        .refine(
          (value) => value === "" || onlyDigits(value).length === 10,
          "Telefon 10 haneli olmalıdır",
        ),
      Email: z
        .string()
        .trim()
        .refine(
          (value) => value === "" || z.email().safeParse(value).success,
          "Geçerli bir e-posta giriniz",
        ),
      Durum: z.boolean(),
      YetkiKullanici: z.boolean(),
      YetkiGrup: z.boolean(),
      YetkiSirket: z.boolean(),
      YetkiSube: z.boolean(),
    })
    .superRefine((values, ctx) => {
      // Düzenlemede şifre boş bırakılabilir; yeni kullanıcıda zorunlu.
      if (!isEditMode && values.Sifre.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["Sifre"],
          message: "Şifre zorunludur",
        });
      }
      if (values.Sifre.length > 0 && values.Sifre.length < 6) {
        ctx.addIssue({
          code: "custom",
          path: ["Sifre"],
          message: "Şifre en az 6 karakter olmalıdır",
        });
      }
      if (values.Sifre !== values.SifreTekrar) {
        ctx.addIssue({
          code: "custom",
          path: ["SifreTekrar"],
          message: "Şifreler eşleşmiyor",
        });
      }
    });

type KullaniciForm = z.infer<ReturnType<typeof createSchema>>;

// 2. ve 3. adım kayıtlı kullanıcı gerektirir (yetki alanları kendi formuna
// sahip ve IDKullanici ister); yeni kullanıcıda 1. adım kaydedilmeden geçilemez.
const STEPS = [
  {
    id: "bilgiler",
    label: "Kullanıcı Bilgileri",
    fields: ["KullaniciAdi", "Ad", "Sifre", "SifreTekrar", "Tel", "Email"],
  },
  {
    id: "yetkiler",
    label: "Durum ve Yetkiler",
    fields: ["Durum", "YetkiKullanici", "YetkiGrup", "YetkiSirket", "YetkiSube"],
  },
  { id: "alanlar", label: "Yetki Alanları", fields: [] },
] as const satisfies readonly {
  id: string;
  label: string;
  fields: readonly (keyof KullaniciForm)[];
}[];

const DEFAULT_VALUES: KullaniciForm = {
  KullaniciAdi: "",
  Ad: "",
  Sifre: "",
  SifreTekrar: "",
  Tel: "",
  Email: "",
  Durum: true,
  YetkiKullanici: false,
  YetkiGrup: false,
  YetkiSirket: false,
  YetkiSube: false,
};

type SwitchSatiriProps = {
  control: Control<KullaniciForm>;
  name: "Durum" | "YetkiKullanici" | "YetkiGrup" | "YetkiSirket" | "YetkiSube";
  baslik: string;
  aciklama: string;
  disabled?: boolean;
};

/** Başlık + açıklama solda, anahtar sağda — tek satırlık ayar kartı. */
const SwitchSatiri = ({
  control,
  name,
  baslik,
  aciklama,
  disabled,
}: SwitchSatiriProps) => (
  <div className="flex items-center justify-between gap-4 rounded-lg border border-border px-4 py-3">
    <div className="min-w-0">
      <p className="text-sm font-medium text-foreground">{baslik}</p>
      <p className="text-xs text-muted-foreground">{aciklama}</p>
    </div>
    <FormSwitch
      control={control}
      name={name}
      className="w-auto p-0"
      disabled={disabled}
    />
  </div>
);

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Verilirse düzenleme modu. */
  kullanici?: SelectKullaniciResponseType | null;
  onSuccess?: () => void;
};

const KullaniciEkle = ({ open, onOpenChange, kullanici, onSuccess }: Props) => {
  const isEditMode = Boolean(kullanici);
  // Yeni kullanıcı 1. adımda kaydedilince dialog kapanmadan o kayıtla devam eder.
  const [kayitli, setKayitli] = useState<SelectKullaniciResponseType | null>(
    null,
  );
  const aktifKullanici = kullanici ?? kayitli;
  const hasRecord = Boolean(aktifKullanici);
  const { mutateAsync: createKullanici, isPending: isCreating } =
    useCreateKullanici();
  const { mutateAsync: updateKullanici, isPending: isUpdating } =
    useUpdateKullanici();

  const { refetch: refetchKullaniciList } = useKullaniciList(open);

  const isSaving = hasRecord ? isUpdating : isCreating;
  const schema = useMemo(() => createSchema(hasRecord), [hasRecord]);

  const form = useForm<KullaniciForm>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  // Dialog kapanınca ilk adıma dön (render sırasında sıfırlama)
  const [activeStep, setActiveStep] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setActiveStep(0);
      setKayitli(null);
    }
  }
  const lastStep = STEPS.length - 1;
  const { errors } = form.formState;

  const stepHasError = (index: number) =>
    STEPS[index].fields.some((field) => Boolean(errors[field]));

  const goNext = async () => {
    const isValid = await form.trigger([...STEPS[activeStep].fields]);
    if (!isValid) {
      toast.error("Lütfen bu adımdaki alanları kontrol edin.");
      return;
    }
    setActiveStep((step) => Math.min(step + 1, lastStep));
  };

  useEffect(() => {
    if (!open) {
      form.reset(DEFAULT_VALUES);
      return;
    }

    if (kullanici) {
      form.reset({
        ...DEFAULT_VALUES,
        KullaniciAdi: kullanici.KullaniciAdi ?? "",
        Ad: kullanici.Ad ?? "",
        Tel: formatTel(kullanici.Tel),
        Email: kullanici.Email ?? "",
        Durum: Boolean(kullanici.Durum),
        YetkiKullanici: Boolean(kullanici.YetkiKullanici),
        YetkiGrup: Boolean(kullanici.YetkiGrup),
        YetkiSirket: Boolean(kullanici.YetkiSirket),
        YetkiSube: Boolean(kullanici.YetkiSube),
      });
      return;
    }

    form.reset(DEFAULT_VALUES);
  }, [open, kullanici, form]);

  const handleSubmit = async (values: KullaniciForm) => {
    const ortak = {
      Ad: values.Ad.trim(),
      Sifre: values.Sifre,
      Tel: onlyDigits(values.Tel),
      Email: values.Email.trim(),
    };

    try {
      if (aktifKullanici) {
        await updateKullanici({
          IDKullanici: aktifKullanici.IDKullanici,
          ...ortak,
          Durum: values.Durum ? 1 : 0,
          YetkiKullanici: values.YetkiKullanici ? 1 : 0,
          YetkiGrup: values.YetkiGrup ? 1 : 0,
          YetkiSirket: values.YetkiSirket ? 1 : 0,
          YetkiSube: values.YetkiSube ? 1 : 0,
        });
        toast.success("Kullanıcı başarıyla güncellendi.");
        onSuccess?.();
        onOpenChange(false);
        return;
      }

      const kullaniciAdi = values.KullaniciAdi.trim();
      await createKullanici({ KullaniciAdi: kullaniciAdi, ...ortak });

      // Insert yanıtı ID döndürmediği için kayıt listeden kullanıcı adıyla bulunur.
      const { data: liste } = await refetchKullaniciList();
      const olusan = liste?.find(
        (k) => k.KullaniciAdi?.toLowerCase() === kullaniciAdi.toLowerCase(),
      );
      if (!olusan) {
        toast.success("Kullanıcı oluşturuldu. Yetkileri listeden düzenleyebilirsiniz.");
        onSuccess?.();
        onOpenChange(false);
        return;
      }

      setKayitli(olusan);
      toast.success("Kullanıcı oluşturuldu. Şimdi yetkilerini tanımlayabilirsiniz.");
      onSuccess?.();
      setActiveStep(1);
    } catch (error) {
      toast.error(
        (error instanceof Error && error.message) ||
          (hasRecord
            ? "Kullanıcı güncellenemedi."
            : "Kullanıcı oluşturulamadı."),
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl md:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {isEditMode ? "Kullanıcıyı Düzenle" : "Yeni Kullanıcı Ekle"}
          </DialogTitle>
          <DialogDescription>
            {isEditMode
              ? ""
              : "Önce kullanıcı bilgilerini kaydedin; ardından yetkilerini ve yetki alanlarını tanımlayabilirsiniz."}
          </DialogDescription>
        </DialogHeader>

        <Stepper
          steps={STEPS.map((step, index) => ({
            id: step.id,
            label: step.label,
            hasError: stepHasError(index),
          }))}
          activeStep={activeStep}
          onStepClick={setActiveStep}
          isStepClickable={(index) => hasRecord || index === 0}
        />

        {/* Sabit yükseklik: adım değişince modal büyüyüp küçülmesin,
            uzun içerik (yetki listesi) kendi içinde kaydırılır. Pasif adımlar
            "hidden" ama mount kalır. Yetki alanları kendi <form>'una sahip,
            bu yüzden bilgi formunun dışında. */}
        <div className="h-72 overflow-y-auto pr-1">
          <form
            id={FORM_ID}
            onSubmit={form.handleSubmit(handleSubmit, (submitErrors) => {
              const firstErrorStep = STEPS.findIndex((step) =>
                step.fields.some((field) => Boolean(submitErrors[field])),
              );
              if (firstErrorStep !== -1) setActiveStep(firstErrorStep);
            })}
            className={cn(activeStep === 2 && "hidden")}
          >
            <div
              className={cn(
                "grid grid-cols-1 gap-3 sm:grid-cols-2",
                activeStep !== 0 && "hidden",
              )}
            >
              <FormInput
                control={form.control}
                name="KullaniciAdi"
                label="Kullanıcı Adı"
                autoComplete="off"
                vertical={false}
                disabled={hasRecord || isSaving}
              />
              <FormInput
                control={form.control}
                name="Ad"
                label="Ad Soyad"
                vertical={false}
                disabled={isSaving}
              />
              <FormInput
                control={form.control}
                name="Tel"
                label="Telefon"
                placeholder="555 444 22 33"
                format="tel"
                vertical={false}
                disabled={isSaving}
              />
              <FormInput
                control={form.control}
                name="Email"
                label="E-posta"
                type="email"
                placeholder="ornek@firma.com"
                vertical={false}
                disabled={isSaving}
              />
              <FormInput
                control={form.control}
                name="Sifre"
                label="Şifre"
                type="password"
                autoComplete="new-password"
                placeholder={
                  hasRecord ? "Değiştirmek istemiyorsanız boş bırakın" : ""
                }
                vertical={false}
                disabled={isSaving}
              />
              <FormInput
                control={form.control}
                name="SifreTekrar"
                label="Şifre Tekrar"
                type="password"
                autoComplete="new-password"
                vertical={false}
                disabled={isSaving}
              />
            </div>

            <div className={cn("space-y-4", activeStep !== 1 && "hidden")}>
              <SwitchSatiri
                control={form.control}
                name="Durum"
                baslik="Aktif"
                aciklama="Kapalıysa kullanıcı sisteme giriş yapamaz."
                disabled={isSaving}
              />
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  Yetkiler
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <SwitchSatiri
                    control={form.control}
                    name="YetkiKullanici"
                    baslik="Kullanıcı Yetkisi"
                    aciklama="Kullanıcıları yönetebilir."
                    disabled={isSaving}
                  />
                  <SwitchSatiri
                    control={form.control}
                    name="YetkiGrup"
                    baslik="Grup Yetkisi"
                    aciklama="Grup kayıtlarını yönetebilir."
                    disabled={isSaving}
                  />
                  <SwitchSatiri
                    control={form.control}
                    name="YetkiSirket"
                    baslik="Şirket Yetkisi"
                    aciklama="Şirket kayıtlarını yönetebilir."
                    disabled={isSaving}
                  />
                  <SwitchSatiri
                    control={form.control}
                    name="YetkiSube"
                    baslik="Şube Yetkisi"
                    aciklama="Şube kayıtlarını yönetebilir."
                    disabled={isSaving}
                  />
                </div>
              </div>
            </div>
          </form>

          {hasRecord && (
            <div className={cn(activeStep !== 2 && "hidden")}>
              <KullaniciYetkileri open={open} kullanici={aktifKullanici} />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            appearance="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
            className="sm:mr-auto"
          >
            {hasRecord ? "Kapat" : "İptal"}
          </Button>
          {hasRecord && activeStep > 0 && (
            <Button
              type="button"
              appearance="outline"
              onClick={() => setActiveStep((step) => step - 1)}
            >
              <ChevronLeft />
              Geri
            </Button>
          )}
          {/* Kayıt yokken 1. adımda ilerlemek = kaydetmek */}
          {!hasRecord ? (
            <Button key="create" type="submit" form={FORM_ID} disabled={isSaving}>
              {isSaving && <Loader2 className="animate-spin" />}
              Kaydet ve Devam Et
            </Button>
          ) : (
            <>
              {activeStep < lastStep && (
                <Button
                  key="next"
                  type="button"
                  appearance="outline"
                  onClick={goNext}
                >
                  İleri
                  <ChevronRight />
                </Button>
              )}
              {/* Yetki alanları Ekle/Sil'de anında kaydedilir; Kaydet bilgi ve
                  durum/yetki anahtarlarını kaydeder (son adımda da görünür). */}
              <Button
                key="submit"
                type="submit"
                form={FORM_ID}
                disabled={isSaving}
              >
                {isSaving && <Loader2 className="animate-spin" />}
                Kaydet
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default KullaniciEkle;
