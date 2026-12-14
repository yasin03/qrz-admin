"use client";

import { useCallback, type ComponentType, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Tipler                                                              */
/* ------------------------------------------------------------------ */

export type SectionItem = {
  key: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Menüde etiketin yanında görünen sayı (ör. bağlı şube sayısı). */
  badge?: number;
  /** Bölümde form hatası varsa menüde kırmızı nokta gösterir. */
  hasError?: boolean;
  /** Sağ panelin başlığı; verilmezse label kullanılır. */
  title?: string;
  description?: string;
  content: ReactNode;
  /**
   * true → içerik form dışında render edilir ve footer gösterilmez
   * (kendi butonları/dialogları olan listeler için; iç içe submit'i önler).
   */
  formless?: boolean;
};

type SectionLayoutProps = {
  header: { title: string; subtitle?: string };
  /** Menü grubu etiketi (ör. "BİLGİ ALANLARI"). */
  groupLabel?: string;
  items: SectionItem[];
  active: string;
  onChange: (key: string) => void;
  /** Form bölümlerini saran `<form>`; verilmezse sade fragment kullanılır. */
  formWrapper?: (children: ReactNode) => ReactNode;
  /** Form bölümlerinin altında gösterilir (Kaydet butonu). */
  footer?: ReactNode;
  /**
   * true → sabit yükseklik; bölüm değişince alan oynamaz, içerik kendi
   * içinde kayar, footer altta sabit kalır (modallar için).
   */
  fixedHeight?: boolean;
  className?: string;
};

/* ------------------------------------------------------------------ */
/* Aktif bölümü URL'de tutan hook                                      */
/* ------------------------------------------------------------------ */

/**
 * Aktif bölüm `?tab=` ile tutulur; bu hook'u kullanan sayfa `<Suspense>`
 * ile sarılmalıdır (useSearchParams).
 */
export function useSectionParam(keys: string[], varsayilan: string) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const param = searchParams.get("tab");
  const active = param && keys.includes(param) ? param : varsayilan;

  const setActive = useCallback(
    (key: string) => {
      const next = new URLSearchParams(searchParams.toString());
      next.set("tab", key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams],
  );

  return [active, setActive] as const;
}

/* ------------------------------------------------------------------ */
/* Bileşen                                                             */
/* ------------------------------------------------------------------ */

/**
 * Soldan ikonlu menü + sağda içerik paneli. Şirket / şube / bölüm
 * düzenleme ekranlarının ortak yapısı. Tüm bölümler mount'lu kalır
 * (pasifler `hidden`), böylece tek form içindeki değerler ve doğrulama
 * bölüm değişince kaybolmaz.
 */
export function SectionLayout({
  header,
  groupLabel,
  items,
  active,
  onChange,
  formWrapper,
  footer,
  fixedHeight,
  className,
}: SectionLayoutProps) {
  const activeItem = items.find((i) => i.key === active) ?? items[0];
  const formItems = items.filter((i) => !i.formless);
  const formlessItems = items.filter((i) => i.formless);

  const renderPanel = (item: SectionItem) => (
    <div key={item.key} hidden={item.key !== activeItem.key}>
      <div className="mb-5 flex items-center gap-3 border-b border-border pb-4">
        <span className="bg-primary/10 text-primary flex size-10 items-center justify-center rounded-lg">
          <item.icon className="size-5" />
        </span>
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {item.title ?? item.label}
          </h2>
          {item.description && (
            <p className="text-muted-foreground text-sm">{item.description}</p>
          )}
        </div>
      </div>
      {item.content}
    </div>
  );

  const formPanels = (
    <>
      {formItems.map(renderPanel)}
      {footer && !activeItem.formless && (
        <div
          className={cn(
            "mt-6 flex justify-end gap-2 border-t border-border pt-4",
            fixedHeight && "bg-card sticky -bottom-5 -mb-5 pb-5",
          )}
        >
          {footer}
        </div>
      )}
    </>
  );

  return (
    <div
      className={cn(
        "flex flex-col gap-4 lg:flex-row",
        fixedHeight ? "h-[70svh] min-h-0" : "lg:items-start",
        className,
      )}
    >
      <aside
        className={cn(
          "bg-sidebar/60 flex flex-col gap-3 rounded-xl border border-border/80 p-3 lg:w-64 lg:shrink-0",
          fixedHeight && "shrink-0 lg:overflow-y-auto",
        )}
      >
        <div className="flex items-center gap-3 px-1">
          <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-full text-base font-bold">
            {header.title.trim().charAt(0).toLocaleUpperCase("tr-TR") || "?"}
          </span>
          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-bold text-foreground">
              {header.title}
            </p>
            {header.subtitle && (
              <p className="text-muted-foreground truncate text-xs">
                {header.subtitle}
              </p>
            )}
          </div>
        </div>

        {groupLabel && (
          <p className="text-muted-foreground hidden px-1 text-[11px] font-semibold uppercase tracking-wide lg:block">
            {groupLabel}
          </p>
        )}

        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {items.map((item) => {
            const isActive = item.key === activeItem.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChange(item.key)}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {isActive && (
                  <span className="bg-primary absolute inset-y-1.5 left-0 hidden w-0.5 rounded-full lg:block" />
                )}
                <item.icon className="size-4 shrink-0" />
                <span className="whitespace-nowrap">{item.label}</span>
                {item.hasError && (
                  <span
                    className="bg-destructive size-1.5 rounded-full"
                    aria-label="Bu bölümde hata var"
                  />
                )}
                {item.badge !== undefined && (
                  <Badge className="ml-auto">{item.badge}</Badge>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <div
        className={cn(
          "bg-card min-w-0 flex-1 rounded-xl border border-border/80 p-5 shadow-sm",
          fixedHeight && "min-h-0 overflow-y-auto",
        )}
      >
        {formWrapper ? formWrapper(formPanels) : formPanels}
        {formlessItems.map(renderPanel)}
      </div>
    </div>
  );
}
