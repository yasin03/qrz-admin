"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  Mail,
  Lock,
  Loader2,
  QrCode,
  Clock,
  BarChart3,
  ShieldCheck,
  Users,
  CalendarCheck,
  ArrowRight,
  Wallet,
  FileSpreadsheet,
  PieChart,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useMutation } from "@tanstack/react-query";
import { login } from "@/modules/core/services/auth";
import { useAuthStore, User } from "@/stores/auth-store";
import { FormInput, FormSwitch } from "@/components/forms";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { DemoForm } from "./demo-form";

const loginSchema = z.object({
  username: z.string(),
  password: z.string().min(6, "Şifre en az 6 karakter olmalı"),
  remember: z.boolean().optional(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const Page = () => {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "demo">("login");
  const setUser = useAuthStore((state) => state.setUser);

  const { control, handleSubmit } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "", remember: false },
  });

  const { mutateAsync: loginMutation, isPending } = useMutation({
    mutationFn: login,
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const data = await loginMutation(values);
      console.log("Login response:", data);
      if (String(data?.Sonuc ?? "") != "1") {
        toast.error("Giris basarisiz", {
          description:
            (data?.message as string) || "Kullanici adi veya sifre hatali.",
        });
        return;
      }
      setUser(data as unknown as User);
      const displayName = data?.Ad || values.username;

      toast.success("Giriş başarılı", {
        description: `Hos geldiniz, ${displayName}`,
      });

      router.push("/");
    } catch (error: any) {
      toast.error("Giriş başarısız", {
        description:
          error?.response?.data?.message || "Kullanıcı adı veya şifre hatalı.",
      });
    }
  };

  const features = [
    { icon: QrCode, label: "QR ile Giriş-Çıkış" },
    { icon: Clock, label: "Anlık Mesai Takibi" },
    { icon: CalendarCheck, label: "Vardiya & İzin" },
    { icon: Wallet, label: "Otomatik Bordro" },
    { icon: FileSpreadsheet, label: "Puantaj & Hakediş" },
    { icon: BarChart3, label: "Detaylı Raporlar" },
    { icon: PieChart, label: "Grafiksel Analizler" },
  ];

  const stats = [
    { value: "%99.9", label: "Çalışma süresi" },
    { value: "7/24", label: "Erişim" },
    { value: "Anlık", label: "Senkronizasyon" },
    { value: "KVKK", label: "Uyumlu" },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden lg:h-screen bg-linear-to-br from-[oklch(0.2_0.07_254)] via-[oklch(0.3_0.1_250)] to-[oklch(0.55_0.14_235)] text-white">
      {/* Dekoratif ışık lekeleri */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 -top-32 size-112 rounded-full bg-info/30 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-40 -left-32 size-128 rounded-full bg-info/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/3 top-1/4 size-80 rounded-full bg-white/5 blur-3xl"
      />

      {/* Nokta deseni */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: "radial-gradient(white 1.5px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-6 sm:px-8 lg:h-full lg:min-h-0 lg:px-12 lg:py-8">
        {/* Logo */}
        <a
          href="https://qrzaman.com.tr/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="QR-Zaman web sitesi"
          className="relative block h-9 w-36 lg:h-11 lg:w-44"
        >
          <Image
            src="/logos/logo-sec.png"
            alt="QR-Zaman"
            fill
            className="object-contain object-left"
            priority
          />
        </a>

        <div className="grid flex-1 items-center gap-10 py-8 lg:min-h-0 lg:py-4 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          {/* Tanıtım alanı */}
          <div className="order-2 space-y-8 lg:order-1">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium backdrop-blur">
                <span className="size-2 rounded-full bg-emerald-400" />
                QR tabanlı personel takip sistemi
              </span>

              <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
                Tüm personel takibiniz,
                <br />
                <span className="text-info">tek ekranda.</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-white/75 lg:text-lg">
                QR kod ile giriş-çıkış, vardiya planlama, izin yönetimi ve
                raporlama; ihtiyacınız olan her şey tek panelde, her an elinizin
                altında.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {features.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-sm font-medium backdrop-blur"
                >
                  <Icon className="size-4 text-info" />
                  {label}
                </span>
              ))}
            </div>

            {/* Örnek kartlar */}
            <div className="relative hidden max-w-md space-y-3 lg:[@media(min-height:860px)]:block">
              <div className="animate-float-a flex items-center gap-3 rounded-2xl bg-white p-4 text-foreground shadow-xl">
                <div className="flex size-10 items-center justify-center rounded-xl bg-info/15 text-info">
                  <Users className="size-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Bugün giriş yapan personel
                  </p>
                  <p className="text-xs text-slate-500">
                    Anlık olarak QR okutma ile güncellenir
                  </p>
                </div>
                <span className="rounded-full bg-info/15 px-2.5 py-1 text-xs font-semibold text-info">
                  Canlı
                </span>
              </div>

              <div className="animate-float-b ml-10 flex items-center gap-3 rounded-2xl bg-white p-4 shadow-xl">
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                  <ShieldCheck className="size-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Giriş kaydı alındı
                  </p>
                  <p className="text-xs text-slate-500">
                    Konum doğrulandı · az önce
                  </p>
                </div>
              </div>

              <div className="animate-float-c flex items-center gap-4 rounded-2xl bg-white p-4 shadow-xl">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-600">
                  <Wallet className="size-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Aralık bordrosu hazır
                  </p>
                  <p className="text-xs text-slate-500">
                    Puantaj verileriyle otomatik hesaplandı
                  </p>
                </div>
                <div className="flex h-10 items-end gap-1" aria-hidden>
                  {[40, 65, 50, 80, 100].map((h, i) => (
                    <span
                      key={i}
                      className="w-1.5 rounded-full bg-warning"
                      style={{ height: `${h}%`, opacity: 0.4 + i * 0.15 }}
                    />
                  ))}
                </div>
              </div>
              {/* Yüzen grafik kartı */}
              <div
                className="animate-float-c absolute left-[calc(100%-1rem)] top-1/2 z-10 hidden w-44 -translate-y-1/2 rounded-2xl bg-white p-4 shadow-xl xl:block"
                style={{ animationDelay: "-3s" }}
                aria-hidden
              >
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900">
                    Haftalık mesai
                  </p>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                    +12%
                  </span>
                </div>
                <svg viewBox="0 0 200 64" className="mt-3 h-14 w-full">
                  <defs>
                    <linearGradient
                      id="loginChartFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="oklch(0.734 0.136 222.2)"
                        stopOpacity="0.35"
                      />
                      <stop
                        offset="100%"
                        stopColor="oklch(0.734 0.136 222.2)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d="M0 50 L30 42 L60 46 L90 28 L120 34 L150 16 L180 20 L200 8 L200 64 L0 64 Z"
                    fill="url(#loginChartFill)"
                  />
                  <path
                    d="M0 50 L30 42 L60 46 L90 28 L120 34 L150 16 L180 20 L200 8"
                    fill="none"
                    stroke="oklch(0.734 0.136 222.2)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>Pzt</span>
                  <span>Çar</span>
                  <span>Cum</span>
                  <span>Paz</span>
                </div>
              </div>
            </div>

            <div className="hidden grid-cols-4 divide-x divide-white/15 rounded-2xl border border-white/15 bg-white/10 py-4 backdrop-blur lg:[@media(min-height:760px)]:grid">
              {stats.map((s) => (
                <div key={s.label} className="px-3 text-center">
                  <p className="text-xl font-bold">{s.value}</p>
                  <p className="text-xs text-white/70">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Giriş formu */}
          <div className="relative order-1 flex justify-center lg:order-2 lg:justify-end">
            <Tabs
              value={tab}
              onValueChange={(v) => setTab(v as "login" | "demo")}
              className={cn(
                "w-full gap-0 rounded-4xl bg-card px-6 py-10 text-card-foreground shadow-2xl shadow-black/30 sm:px-8 sm:py-12 lg:px-10",
                tab === "login"
                  ? "max-w-md lg:py-8"
                  : "max-w-xl lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:py-8",
              )}
            >
              <TabsList className="mb-6 h-11 w-full">
                <TabsTrigger value="login">Giriş yap</TabsTrigger>
                <TabsTrigger value="demo">Demo talep et</TabsTrigger>
              </TabsList>

              <TabsContent value="login">
                <div className="mb-6 space-y-1.5 sm:mb-8 mt-4">
                  <h2 className="text-2xl font-bold tracking-tight">
                    Hesabınıza giriş yapın
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Devam etmek için hesap bilgilerinizi girin.
                  </p>
                </div>

                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="space-y-4"
                  noValidate
                >
                  <FormInput
                    control={control}
                    name="username"
                    label="Kullanıcı Adı"
                    autoComplete="username"
                    inputClassName="h-12"
                    vertical={false}
                    startIcon={
                      <Mail className="pointer-events-none size-6 text-muted-foreground" />
                    }
                  />

                  <FormInput
                    control={control}
                    name="password"
                    label="Şifre"
                    type="password"
                    vertical={false}
                    inputClassName="h-12"
                    autoComplete="current-password"
                    startIcon={
                      <Lock className="pointer-events-none size-6 text-muted-foreground" />
                    }
                  />

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FormSwitch
                        control={control}
                        name="remember"
                        className="p-0"
                      />
                      <span className="text-sm text-muted-foreground text-nowrap">
                        Beni hatırla
                      </span>
                    </div>

                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-info hover:underline"
                    >
                      Şifremi unuttum?
                    </Link>
                  </div>

                  <Button
                    type="submit"
                    size="lg"
                    color="primary"
                    appearance="solid"
                    className="h-14 mt-4 w-full  cursor-pointer"
                    disabled={isPending}
                  >
                    {isPending && <Loader2 className="size-4 animate-spin" />}
                    {isPending ? "Giriş yapılıyor..." : "Giriş yap"}
                    {!isPending && <ArrowRight className="size-4" />}
                  </Button>
                </form>

                <p className="mt-12 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="size-3.5 text-info" />
                  Bağlantınız şifreli ve güvenlidir
                </p>

                <p className="mt-3 text-center text-xs text-muted-foreground">
                  Hesabınız yok mu? Yöneticinizle iletişime geçin.
                </p>

                <p className="mt-2 text-center text-xs">
                  <Link
                    href="/yasal"
                    className="font-medium text-info hover:underline"
                  >
                    Gizlilik Politikası ve KVKK Aydınlatma Metni
                  </Link>
                </p>
              </TabsContent>

              <TabsContent value="demo">
                <div className="mb-4 space-y-1.5">
                  <h2 className="text-2xl font-bold tracking-tight">
                    Demo talep edin
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Formu doldurun, ekibimiz sizinle iletişime geçsin.
                  </p>
                </div>
                <DemoForm onBackToLogin={() => setTab("login")} />
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-white/60">
          © {new Date().getFullYear()} QR-Zaman. Tüm hakları saklıdır.
        </div>
      </div>
    </div>
  );
};

export default Page;
