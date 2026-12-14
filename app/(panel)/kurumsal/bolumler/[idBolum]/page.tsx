"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { ArrowLeft, Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormSubmitButton } from "@/components/forms";
import {
  useBolumler,
  useUpdateBolum,
} from "@/modules/core/hooks/use-kurumsal-data";
import {
  BolumForm,
  bolumSchema,
} from "@/modules/core/schemas/kurumsal/bolum.schema";
import { BolumBolumleri } from "@/modules/core/components/kurumsal/bolum/BolumBolumleri";

function BolumDetay() {
  const params = useParams<{ idBolum: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const idBolum = Number(params.idBolum);
  // Bölüm detay SP'si yok; bölüm, şubenin bölüm listesinden bulunur.
  const idSube = Number(searchParams.get("sube"));

  const { data: bolumler = [], isLoading } = useBolumler(idSube);
  const bolum = bolumler.find((b) => b.IDBolum === idBolum);
  const { mutateAsync: updateBolum, isPending } = useUpdateBolum();

  const form = useForm<BolumForm>({
    resolver: zodResolver(bolumSchema),
    defaultValues: { BolumAdi: "" },
  });

  useEffect(() => {
    if (bolum) form.reset({ BolumAdi: bolum.BolumAdi });
  }, [bolum, form]);

  const onSubmit = async (values: BolumForm) => {
    if (!bolum) return;

    try {
      await updateBolum({
        IDBolum: bolum.IDBolum,
        IDSube: bolum.IDSube,
        ...values,
      });
      toast.success("Bölüm başarıyla güncellendi.");
    } catch (error) {
      toast.error(
        (error as { message?: string })?.message || "Bölüm güncellenemedi.",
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

  if (!bolum) {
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
        <p className="text-sm text-destructive">Bölüm bulunamadı.</p>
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
            Bölüm Yönetim Sayfası
          </h1>
          <p className="text-sm text-muted-foreground">{bolum.BolumAdi}</p>
        </div>
      </div>

      <BolumBolumleri
        control={form.control}
        header={{ title: bolum.BolumAdi, subtitle: "Bölüm" }}
        formWrapper={(children) => (
          <form onSubmit={form.handleSubmit(onSubmit)}>{children}</form>
        )}
        footer={
          <FormSubmitButton loading={isPending}>
            <Save className="size-4" />
            Kaydet
          </FormSubmitButton>
        }
      />
    </div>
  );
}

export default function BolumDetayPage() {
  // useSearchParams kullandığı için Suspense gerekir.
  return (
    <Suspense fallback={null}>
      <BolumDetay />
    </Suspense>
  );
}
