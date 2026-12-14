"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useSirketDetay } from "@/modules/core/hooks/use-kurumsal-data";
import { SirketDetayForm } from "@/modules/core/components/kurumsal/sirket/SirketDetayForm";

export default function SirketDetayPage() {
  const params = useParams<{ idSirket: string }>();
  const router = useRouter();
  const idSirket = Number(params.idSirket);

  const { data: sirket } = useSirketDetay(idSirket);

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
            Şirket Yönetim Sayfası
          </h1>
          <p className="text-sm text-muted-foreground">{sirket?.SirketAdi}</p>
        </div>
      </div>

      {/* SirketDetayForm aktif bölümü ?tab= ile tuttuğu için (useSearchParams) Suspense gerekir. */}
      <Suspense fallback={null}>
        <SirketDetayForm idSirket={idSirket} />
      </Suspense>
    </div>
  );
}
