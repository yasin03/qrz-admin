// PDF fontu (react-pdf). Tarayıcıdan bağımsız: hem istemcideki export'lar hem
// sunucuda üretilen e-posta ekleri (lib/eposta) aynı fontu kullanır.
import { Font } from "@react-pdf/renderer";

// react-pdf'in gömülü Helvetica fontu Türkçe karakterleri (Ş, ğ, ı, İ...) ve ₺
// simgesini içermiyor; bu yüzden public/fonts altındaki Roboto kaydediliyor.
export const PDF_FONT_FAMILY = "Roboto";
let isFontRegistered = false;

/**
 * Roboto'yu bir kez kaydeder.
 * @param fontKaynagi public/fonts altındaki dosya adından font adresini üretir.
 *   Verilmezse tarayıcıdaki site adresi kullanılır; sunucuda dosya yolu verilir.
 */
export function registerPdfFont(fontKaynagi?: (dosya: string) => string) {
  if (isFontRegistered) return;
  const kaynak = fontKaynagi ?? ((dosya: string) => `${window.location.origin}/fonts/${dosya}`);
  Font.register({
    family: PDF_FONT_FAMILY,
    fonts: [
      { src: kaynak("Roboto-Regular.ttf"), fontWeight: 400 },
      { src: kaynak("Roboto-Bold.ttf"), fontWeight: 700 },
    ],
  });
  // Uzun kelimelerin tire ile bölünmesini engelle
  Font.registerHyphenationCallback((word) => [word]);
  isFontRegistered = true;
}
