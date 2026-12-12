/*
 * Renk paletleri. Açık/koyu mod next-themes'te (`.dark` sınıfı), palet ise
 * ayrı bir eksen olarak <html data-palette="..."> attribute'unda tutulur.
 * Token değerleri `app/globals.css` içindeki `:root[data-palette=...]`
 * bloklarındadır; buradaki `swatch` sadece menüdeki renk noktası içindir.
 * Seçim tarayıcıda (localStorage) saklanır, kullanıcıya bağlı değildir.
 */

export const PALETTES = [
  { value: "marka", label: "Varsayılan", swatch: "oklch(0.257 0.074 254.8)" },
  { value: "mavi", label: "Mavi", swatch: "oklch(0.49 0.2 262)" },
  { value: "zumrut", label: "Zümrüt", swatch: "oklch(0.45 0.11 163)" },
  { value: "mor", label: "Mor", swatch: "oklch(0.42 0.18 295)" },
  { value: "turuncu", label: "Turuncu", swatch: "oklch(0.5 0.15 45)" },
  { value: "gul", label: "Gül", swatch: "oklch(0.47 0.17 355)" },
  { value: "grafit", label: "Grafit", swatch: "oklch(0.27 0.015 260)" },
] as const;

export type Palette = (typeof PALETTES)[number]["value"];

export const PALETTE_STORAGE_KEY = "qrz-palette";

/** Varsayılan palet; `:root` / `.dark` bloklarının kendisi, attribute yazılmaz. */
export const VARSAYILAN_PALET: Palette = "marka";

export function gecerliPalet(v: unknown): v is Palette {
  return PALETTES.some((p) => p.value === v);
}

/**
 * İlk boyamadan önce <head>'de senkron çalışan script. React hydrate
 * olmadan paleti <html>'e yazar ki sayfa önce marka renginde görünüp
 * sonra değişmesin (next-themes'in mod için yaptığının aynısı).
 */
export const PALETTE_INIT_SCRIPT = `try{var p=localStorage.getItem(${JSON.stringify(
  PALETTE_STORAGE_KEY,
)});if(p&&${JSON.stringify(PALETTES.map((p) => p.value))}.indexOf(p)>-1&&p!==${JSON.stringify(
  VARSAYILAN_PALET,
)})document.documentElement.dataset.palette=p}catch(e){}`;
