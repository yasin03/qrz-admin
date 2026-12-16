"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Home, SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

// Tanımsız URL'lerde (ve notFound() çağrılarında) gösterilen sayfa.
// Kök layout tema sağlayıcısını içerdiği için açık/koyu temaya uyar.
export default function NotFound() {
  const router = useRouter();

  return (
    <main className="flex min-h-svh flex-1 items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
        <div className="mx-auto mb-5 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
          <SearchX className="size-8" />
        </div>
        <p className="text-sm font-semibold tracking-widest text-primary">
          404
        </p>
        <h1 className="mt-1 text-2xl font-bold text-foreground">
          Sayfa bulunamadı
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Aradığınız sayfa taşınmış, silinmiş ya da adres yanlış yazılmış
          olabilir.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            appearance="outline"
            onClick={() => router.back()}
          >
            <ArrowLeft />
            Geri Dön
          </Button>
          <Button asChild>
            <Link href="/">
              <Home />
              Ana Sayfaya Git
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
