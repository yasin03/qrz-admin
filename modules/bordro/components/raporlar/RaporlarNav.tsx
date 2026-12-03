"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Banknote, Fingerprint, HandCoins, Parasol, type LucideIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type RaporNavItem = { href: string; label: string; icon: LucideIcon };

// Bordro rapor sayfaları; yeni bordro raporu buraya eklenir. Diğer modüller kendi listesini verir.
const NAV_ITEMS: RaporNavItem[] = [
  {
    href: "/raporlar/pdks-raporu",
    label: "PDKS Raporu",
    icon: Fingerprint,
  },
  {
    href: "/raporlar/izin-raporu",
    label: "İzin Raporları",
    icon: Parasol,
  },
  {
    href: "/raporlar/avans-raporu",
    label: "Avans Raporları",
    icon: HandCoins,
  },
  {
    href: "/raporlar/bordro-raporu",
    label: "Maaş Raporu",
    icon: Banknote,
  },
];

const RaporlarNav = ({
  collapsed = false,
  items = NAV_ITEMS,
}: {
  collapsed?: boolean;
  items?: RaporNavItem[];
}) => {
  const pathname = usePathname();

  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col">
      {items.map((item) => {
        const isActive = pathname.startsWith(item.href);

        const link = (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            className={cn(
              buttonVariants({ variant: "secondary", appearance: "ghost" }),
              "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground shrink-0 justify-start",
              collapsed && "lg:justify-center lg:px-0",
              isActive &&
                "bg-sidebar-accent text-sidebar-accent-foreground font-medium",
            )}
          >
            <item.icon />
            <span className={cn(collapsed && "lg:hidden")}>{item.label}</span>
          </Link>
        );

        if (!collapsed) return link;

        return (
          <Tooltip key={item.href}>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
};

export default RaporlarNav;
