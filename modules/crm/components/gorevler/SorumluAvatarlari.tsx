"use client";

import { cn } from "@/lib/utils";
import { basHarfler } from "@/modules/crm/lib/gorev";
import type { CrmGorevSorumlu } from "@/modules/crm/types/gorev";

type Props = {
  sorumlular: CrmGorevSorumlu[];
  /** Bu sayıdan fazlası "+N" olarak gösterilir. */
  enFazla?: number;
  size?: "sm" | "md";
  className?: string;
};

/** Sorumluların baş harfleri, üst üste binen yuvarlaklar. Üzerine gelince tam ad. */
export function SorumluAvatarlari({ sorumlular, enFazla = 3, size = "sm", className }: Props) {
  if (!sorumlular.length) return <span className="text-muted-foreground">-</span>;

  const gorunen = sorumlular.slice(0, enFazla);
  const kalan = sorumlular.length - gorunen.length;
  const boyut = size === "sm" ? "size-6 text-[10px]" : "size-8 text-xs";

  return (
    <div
      className={cn("flex items-center -space-x-1.5", className)}
      title={sorumlular.map((s) => s.Ad ?? "").join(", ")}
    >
      {gorunen.map((s) => (
        <span
          key={String(s.IDKullanici)}
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full border-2 border-background bg-primary/15 font-semibold text-primary",
            boyut,
          )}
        >
          {basHarfler(s.Ad)}
        </span>
      ))}
      {kalan > 0 && (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted font-semibold text-muted-foreground",
            boyut,
          )}
        >
          +{kalan}
        </span>
      )}
    </div>
  );
}
