"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Monitor, Moon, Palette as PaletteIcon, Sun } from "lucide-react";

import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { usePalette } from "@/hooks/use-palette";
import { PALETTES, gecerliPalet } from "@/lib/theme-palettes";

const MODLAR = [
  { value: "light", label: "Açık", icon: Sun },
  { value: "dark", label: "Koyu", icon: Moon },
  { value: "system", label: "Sistem", icon: Monitor },
] as const;

const bosAbone = () => () => {};

/** Profil menüsündeki "Tema" alt menüsü: açık/koyu/sistem modu + renk paleti. */
export function ThemeSubmenu() {
  const { theme, setTheme } = useTheme();
  const { palette, setPalette } = usePalette();
  // next-themes seçimi sadece istemcide bilinir; sunucu render'ında hiçbir
  // mod işaretli görünmesin diye mount olana kadar boş değer veriyoruz.
  const mounted = useSyncExternalStore(bosAbone, () => true, () => false);

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <PaletteIcon />
        Tema
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="w-48">
        <DropdownMenuLabel>Görünüm</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mounted ? theme : ""}
          onValueChange={setTheme}
        >
          {MODLAR.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem
              key={value}
              value={value}
              // Seçim menüyü kapatmasın; kullanıcı seçenekleri art arda deneyebilsin.
              onSelect={(e) => e.preventDefault()}
            >
              <Icon />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>

        <DropdownMenuSeparator />

        <DropdownMenuLabel>Renk</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={palette}
          onValueChange={(v) => gecerliPalet(v) && setPalette(v)}
        >
          {PALETTES.map((p) => (
            <DropdownMenuRadioItem
              key={p.value}
              value={p.value}
              onSelect={(e) => e.preventDefault()}
            >
              <span
                aria-hidden
                className="size-4 shrink-0 rounded-full ring-1 ring-foreground/15"
                style={{ backgroundColor: p.swatch }}
              />
              {p.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
