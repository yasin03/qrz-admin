"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, Briefcase, Building2, Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormSubmitButton } from "@/components/forms";
import {
  SectionLayout,
  useSectionParam,
} from "@/components/customs/SectionLayout";
import { useGruplar, useUpdateGrup } from "@/modules/core/hooks/use-kurumsal-data";
import {
  createGrupSchema,
  CreateGrupForm,
} from "@/modules/core/schemas/kurumsal/grup.schema";
import {
  GRUP_FORM_VARSAYILAN,
  GrupFormFields,
} from "@/modules/core/components/kurumsal/grup/GrupFormFields";
import Sirket from "@/modules/core/components/kurumsal/sirket/Sirket";

function GrupDetay() {
  const params = useParams<{ idGurup: string }>();
  const router = useRouter();
  const idGurup = Number(params.idGurup);

  // Grup detay SP'si yok; grup, grup listesinden bulunur.
  const { data: gruplar = [], isLoading } = useGruplar();
  const grup = gruplar.find((g) => g.IDGurup === idGurup);
  const { mutateAsync: updateGrup, isPending } = useUpdateGrup();

  const [active, setActive] = useSectionParam(["bilgi", "sirketler"], "bilgi");

  const form = useForm<CreateGrupForm>({
    resolver: zodResolver(createGrupSchema),
    defaultValues: GRUP_FORM_VARSAYILAN,
  });

  useEffect(() => {
    if (!grup) return;
    form.reset({
      GurupAdi: grup.GurupAdi,
      YetkiliKisi: grup.YetkiliKisi ?? "",
      Tel: grup.Tel ?? "",
      IsTel: grup.IsTel ?? "",
      Durum: Boolean(Number(grup.Durum)),
      SadeceSirketYetkisi: Boolean(Number(grup.SadeceSirketYetkisi)),
    });
  }, [grup, form]);

  const onSubmit = async (values: CreateGrupForm) => {
    if (!grup) return;

    try {
      await updateGrup({
        IDGurup: grup.IDGurup,
        GurupAdi: values.GurupAdi,
        YetkiliKisi: values.YetkiliKisi,
        Tel: values.Tel,
        IsTel: values.IsTel,
        Durum: values.Durum ? 1 : 0,
        SadeceSirketYetkisi: values.SadeceSirketYetkisi ? 1 : 0,
        SirketSayisi: grup.SirketSayisi,
      });
      toast.success("Grup başarıyla güncellendi.");
    } catch (error) {
      toast.error(
        (error as { message?: string })?.message || "Grup güncellenemedi.",
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center text-muted-foreground">
        <Loader2 className="size-6 animate-spin" />
      </div>
    );
  }

  if (!grup) {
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
        <p className="text-sm text-destructive">Grup bulunamadı.</p>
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
          <h1 className="text-xl font-bold sm:text-2xl">
            Grup Yönetim Sayfası
          </h1>
          <p className="text-sm text-muted-foreground">{grup.GurupAdi}</p>
        </div>
      </div>

      <SectionLayout
        header={{
          title: grup.GurupAdi,
          subtitle: `Bağlı Şirket (${grup.SirketSayisi ?? 0})`,
        }}
        groupLabel="BİLGİ ALANLARI"
        active={active}
        onChange={setActive}
        formWrapper={(children) => (
          <form onSubmit={form.handleSubmit(onSubmit)}>{children}</form>
        )}
        footer={
          <FormSubmitButton loading={isPending}>
            <Save className="size-4" />
            Kaydet
          </FormSubmitButton>
        }
        items={[
          {
            key: "bilgi",
            label: "Grup Bilgisi",
            icon: Building2,
            title: "Grup Bilgisi",
            description: "Grup adı, yetkili ve iletişim bilgileri",
            hasError: Object.keys(form.formState.errors).length > 0,
            content: <GrupFormFields control={form.control} isEditMode />,
          },
          {
            key: "sirketler",
            label: "Bağlı Şirketler",
            icon: Briefcase,
            badge: grup.SirketSayisi ?? 0,
            title: "Bağlı Şirketler",
            description: "Gruba bağlı şirketler",
            formless: true,
            content: <Sirket idGurup={grup.IDGurup} />,
          },
        ]}
      />
    </div>
  );
}

export default function GrupDetayPage() {
  // useSectionParam useSearchParams kullandığı için Suspense gerekir.
  return (
    <Suspense fallback={null}>
      <GrupDetay />
    </Suspense>
  );
}
