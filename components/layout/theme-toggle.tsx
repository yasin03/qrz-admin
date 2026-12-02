"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

import { Button } from "@/components/ui/button";
import { HeaderTooltip } from "./header-tooltip";

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  // next-themes ilk render'da server ile client'ın hangi temada olduğunu
  // bilemez (localStorage sadece client'ta okunur) — bu yüzden mount
  // olana kadar sabit bir ikon gösterip hydration mismatch'ini önlüyoruz.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === "dark";

  const etiket = isDark ? "Açık moda geç" : "Koyu moda geç";

  return (
    <HeaderTooltip label={etiket}>
      <Button
        variant="secondary"
        appearance="outline"
        size="icon"
        aria-label={etiket}
        onClick={() => setTheme(isDark ? "light" : "dark")}
      >
        {mounted ? isDark ? <Sun /> : <Moon /> : <Moon className=" opacity-0" />}
      </Button>
    </HeaderTooltip>
  );
}
