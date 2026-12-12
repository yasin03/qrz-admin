"use client";

import { useCallback, useSyncExternalStore } from "react";

import {
  PALETTE_STORAGE_KEY,
  VARSAYILAN_PALET,
  gecerliPalet,
  type Palette,
} from "@/lib/theme-palettes";

/*
 * Paletin tek doğruluk kaynağı <html data-palette> attribute'udur (ilk
 * yüklemede layout'taki inline script yazar). Context/provider yerine
 * useSyncExternalStore kullanılıyor: sunucuda varsayılan palet döner,
 * istemcide DOM okunur — hydration uyumsuzluğu ve effect içinde setState
 * olmadan. Başka sekmede yapılan değişiklik `storage` olayıyla yansır.
 */

const DEGISIM_OLAYI = "qrz-palette-change";

function paletiUygula(p: Palette) {
  if (p === VARSAYILAN_PALET) {
    delete document.documentElement.dataset.palette;
  } else {
    document.documentElement.dataset.palette = p;
  }
}

function abone(bildir: () => void) {
  const storageDinle = (e: StorageEvent) => {
    if (e.key !== PALETTE_STORAGE_KEY) return;
    paletiUygula(gecerliPalet(e.newValue) ? e.newValue : VARSAYILAN_PALET);
    bildir();
  };
  window.addEventListener(DEGISIM_OLAYI, bildir);
  window.addEventListener("storage", storageDinle);
  return () => {
    window.removeEventListener(DEGISIM_OLAYI, bildir);
    window.removeEventListener("storage", storageDinle);
  };
}

function anlikPalet(): Palette {
  const p = document.documentElement.dataset.palette;
  return gecerliPalet(p) ? p : VARSAYILAN_PALET;
}

/** Seçili renk paleti ve değiştirici; seçim localStorage'da saklanır. */
export function usePalette() {
  const palette = useSyncExternalStore(
    abone,
    anlikPalet,
    () => VARSAYILAN_PALET,
  );

  const setPalette = useCallback((p: Palette) => {
    paletiUygula(p);
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, p);
    } catch {
      // Gizli mod / dolu kota: palet bu oturumda yine uygulanır, sadece kalıcı olmaz.
    }
    window.dispatchEvent(new Event(DEGISIM_OLAYI));
  }, []);

  return { palette, setPalette };
}
