"use client";

import { useState } from "react";
import {
  Building,
  Building2,
  ChevronDown,
  ContactRound,
  LifeBuoy,
  LogOut,
  MessageCircleQuestion,
  SlidersHorizontal,
  User,
  UserCircle2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { logout } from "@/modules/core/services/auth";
import { useAuthStore, useHasRole } from "@/stores/auth-store";
import { KULLANICI_TIPI } from "@/lib/roles";
import { HeaderTooltip } from "./header-tooltip";

const ProfileMenu = () => {
  const router = useRouter();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const isPersonel = useHasRole(KULLANICI_TIPI.PERSONEL);
  const isAdmin = useHasRole(KULLANICI_TIPI.ADMIN);
  const user = useAuthStore((state) => state.user);
  const clearUser = useAuthStore((state) => state.clearUser);
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);

    try {
      await logout();
    } finally {
      // Önceki kullanıcının cache'lenmiş verileri (gruplar, şirketler vb.)
      // sonraki girişte görünmesin diye React Query cache'ini boşaltıyoruz.
      queryClient.clear();
      clearUser();
      setIsLoggingOut(false);
      router.push("/login");
      router.refresh();
    }
  };

  return (
    <DropdownMenu>
      <HeaderTooltip label="Profil ve ayarlar">
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" appearance="outline" className="gap-2">
            <UserCircle2 className="size-5" />
            <span className="hidden sm:inline">{user?.Ad ?? "Kullanıcı"}</span>
            <ChevronDown className="size-4" />
          </Button>
        </DropdownMenuTrigger>
      </HeaderTooltip>

      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={() => router.push("/profile")}>
          <User />
          Profil Bilgileri
        </DropdownMenuItem>

        {!isPersonel && (
          <>
            <DropdownMenuItem onClick={() => router.push("/kurumsal")}>
              <Building />
              Kurumsal Yönetim
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => router.push("/kurumsal/kullanici-yonetimi")}
            >
              <ContactRound />
              Kullanıcı Yönetimi
            </DropdownMenuItem>
          </>
        )}

        {isAdmin && (
          <DropdownMenuItem onClick={() => router.push("/sistem")}>
            <SlidersHorizontal />
            Sistem Parametreleri
          </DropdownMenuItem>
        )}
        {!isPersonel && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="info"
              onClick={() => router.push("/destek")}
            >
              <MessageCircleQuestion />
              Yardım & Destek
            </DropdownMenuItem>
          </>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="bg-destructive/10 font-medium focus:bg-destructive/15 dark:bg-destructive/15 dark:focus:bg-destructive/25"
          disabled={isLoggingOut}
          onClick={handleLogout}
        >
          <LogOut />
          {isLoggingOut ? "Çıkış Yapılıyor..." : "Çıkış Yap"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ProfileMenu;
