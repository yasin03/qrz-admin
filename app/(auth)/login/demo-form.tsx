"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  ArrowRight,
  Building2,
  CircleCheck,
  Loader2,
  Mail,
  Phone,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormCheckbox, FormInput, FormSelect } from "@/components/forms";
import { IL_SECENEKLERI } from "@/constants/iller";
import {
  DEMO_TALEP_VARSAYILAN,
  HONEYPOT_ALANI,
  PERSONEL_ARALIKLARI,
  demoTalepSchema,
  type DemoTalepValues,
} from "./demo-schema";
import { demoTalepGonder } from "./actions";

export function DemoForm({ onBackToLogin }: { onBackToLogin: () => void }) {
  const [sent, setSent] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DemoTalepValues>({
    resolver: zodResolver(demoTalepSchema),
    defaultValues: DEMO_TALEP_VARSAYILAN,
  });

  const onSubmit = async (values: DemoTalepValues) => {
    try {
      const result = await demoTalepGonder(values);
      if (result.status === "success") {
        reset(DEMO_TALEP_VARSAYILAN);
        setSent(true);
        return;
      }
      toast.error("Talebiniz gönderilemedi", {
        description:
          result.status === "error" && result.code === "rateLimited"
            ? "Kısa sürede çok fazla gönderim yaptınız. Lütfen birkaç dakika sonra tekrar deneyin."
            : result.status === "invalid"
              ? "Lütfen işaretli alanları kontrol edin."
              : "Formunuz şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.",
      });
    } catch {
      toast.error("Talebiniz gönderilemedi", {
        description: "Lütfen daha sonra tekrar deneyin.",
      });
    }
  };

  if (sent) {
    return (
      <div className="flex flex-col items-center gap-3 py-8 text-center">
        <CircleCheck className="size-14 text-emerald-500" />
        <h3 className="text-xl font-bold">Talebiniz alındı</h3>
        <p className="max-w-xs text-sm text-muted-foreground">
          Teşekkürler! Ekibimiz en kısa sürede sizinle iletişime geçecek.
        </p>
        <Button
          type="button"
          color="primary"
          appearance="outline"
          className="mt-3"
          onClick={() => {
            setSent(false);
            onBackToLogin();
          }}
        >
          Girişe dön
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          control={control}
          name="name"
          vertical={false}
          inputClassName="h-12"
          startIcon={
            <User className="pointer-events-none size-5 text-muted-foreground" />
          }
          label="Ad soyad"
          placeholder="Adınız ve soyadınız"
          autoComplete="name"
          required
        />
        <FormInput
          control={control}
          name="company"
          vertical={false}
          inputClassName="h-12"
          startIcon={
            <Building2 className="pointer-events-none size-5 text-muted-foreground" />
          }
          label="Şirket"
          placeholder="Şirketinizin adı"
          autoComplete="organization"
          required
        />
        <FormInput
          control={control}
          name="email"
          vertical={false}
          inputClassName="h-12"
          startIcon={
            <Mail className="pointer-events-none size-5 text-muted-foreground" />
          }
          type="email"
          label="E-posta"
          placeholder="ornek@sirket.com"
          autoComplete="email"
          required
        />
        <FormInput
          control={control}
          name="phone"
          vertical={false}
          inputClassName="h-12"
          startIcon={
            <Phone className="pointer-events-none size-5 text-muted-foreground" />
          }
          type="tel"
          format="tel"
          label="Telefon"
          placeholder="5xx xxx xx xx"
          autoComplete="tel"
          required
        />
        <FormSelect
          control={control}
          name="employees"
          vertical={false}
          triggerClassName="min-h-12!"
          label="Personel sayısı"
          placeholder="Seçin"
          options={PERSONEL_ARALIKLARI}
          required
        />
        <FormSelect
          control={control}
          name="province"
          vertical={false}
          triggerClassName="min-h-12!"
          label="İl"
          placeholder="Seçin"
          options={IL_SECENEKLERI}
          required
        />
      </div>

      <FormInput
        control={control}
        name="message"
        vertical={false}
        type="textarea"
        rows={4}
        label="Mesajınız"
        placeholder="Eklemek istediklerinizi yazın"
      />

      {/* Honeypot: kullanıcı görmez, botlar doldurur */}
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="absolute left-[9999px] size-0 opacity-0"
        {...register(HONEYPOT_ALANI)}
      />

      <div className="space-y-2 pt-1">
        <FormCheckbox
          control={control}
          name="consent"
          className="items-start [&_label]:text-[11px] [&_label]:leading-snug"
          label={
            <span>
              <Link
                href="/yasal"
                target="_blank"
                className="font-medium text-info hover:underline"
              >
                KVKK Aydınlatma Metni
              </Link>
              &apos;ni ve Gizlilik Politikası&apos;nı okudum; bilgilerimin
              talebimi yanıtlamak amacıyla işlenmesini kabul ediyorum.
            </span>
          }
        />
        {errors.consent && (
          <p className="text-xs text-destructive">{errors.consent.message}</p>
        )}
        <FormCheckbox
          control={control}
          name="marketing"
          className="items-start [&_label]:text-[11px] [&_label]:leading-snug"
          label="Kampanya, yenilik ve bilgilendirmeler için benimle e-posta, SMS ve telefonla iletişime geçilmesine izin veriyorum."
        />
      </div>

      <Button
        type="submit"
        size="lg"
        color="primary"
        appearance="solid"
        className="mt-2 h-12 w-full cursor-pointer"
        disabled={isSubmitting}
      >
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        {isSubmitting ? "Gönderiliyor..." : "Demo talebini gönder"}
        {!isSubmitting && <ArrowRight className="size-4" />}
      </Button>
    </form>
  );
}
