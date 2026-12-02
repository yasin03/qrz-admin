"use client";
import Link from "next/link";
import { MessageCircleQuestion, PanelLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeaderTooltip } from "./header-tooltip";
import HeaderCompany from "./header-company";
import ProfileMenu from "./profile-menu";
import { ModuleSwitcher } from "./module-switcher";
import { ThemeToggle } from "./theme-toggle";
import { useAuthHasHydrated, useHasRole } from "@/stores/auth-store";
import { KULLANICI_TIPI } from "@/lib/roles";
import { HeaderCalendar } from "./header-calendar";

type HeaderProps = {
  onToggleSidebar: () => void;
};

export function Header({ onToggleSidebar }: HeaderProps) {
  const isPersonel = useHasRole(KULLANICI_TIPI.PERSONEL);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur lg:px-6">
      <div className="flex items-center gap-3">
        <HeaderTooltip label="Menüyü daralt / genişlet">
          <Button
            type="button"
            variant="secondary"
            appearance="outline"
            size="icon"
            onClick={onToggleSidebar}
            aria-label="Kenar çubuğunu daralt veya genişlet"
          >
            <PanelLeft className="size-5" />
          </Button>
        </HeaderTooltip>
        {!isPersonel && <HeaderCompany />}
      </div>

      <div className="flex items-center gap-2">
        <HeaderCalendar />

        <ThemeToggle />
        {!isPersonel && (
          <HeaderTooltip label="Yardım & Destek">
            <Button
              asChild
              variant="primary"
              appearance="soft"
              size="icon"
              aria-label="Yardım & Destek"
            >
              <Link href="/destek">
                <MessageCircleQuestion />
              </Link>
            </Button>
          </HeaderTooltip>
        )}
        <ModuleSwitcher />
        <ProfileMenu />
      </div>
    </header>
  );
}
