// Olay → işleyici eşlemesi. Mail gönderen her olay buraya kaydedilir
// (CERCEVE gönderilmez, sadece diğerlerini sarar). Sadece sunucuda kullanılır.

import { hesapEkstresiEpostaIsleyici } from "@/modules/crm/eposta/hesap-ekstresi";
import { teklifEpostaIsleyici } from "@/modules/crm/eposta/teklif";

import type { EpostaIsleyici } from "./isleyici";
import type { EpostaOlayKodu } from "./olaylar";

export const EPOSTA_ISLEYICILERI: Partial<Record<EpostaOlayKodu, EpostaIsleyici>> = {
  TEKLIF_GONDER: teklifEpostaIsleyici,
  HESAP_EKSTRESI: hesapEkstresiEpostaIsleyici,
};
