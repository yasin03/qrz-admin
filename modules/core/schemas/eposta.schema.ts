import { z } from "zod";

import { epostaAdresleri, gecersizAdres } from "@/modules/core/lib/eposta";

const metin = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter.`);

const EN_FAZLA_ALICI = 10;

/** Virgülle ayrılmış adres listesi. */
const adresListesi = (zorunlu: boolean) =>
  z.string().superRefine((v, ctx) => {
    const liste = epostaAdresleri(v);
    if (zorunlu && !liste.length) {
      ctx.addIssue({ code: "custom", message: "Alıcı zorunludur." });
      return;
    }
    if (liste.length > EN_FAZLA_ALICI) {
      ctx.addIssue({ code: "custom", message: `En fazla ${EN_FAZLA_ALICI} adres girilebilir.` });
      return;
    }
    const hatali = gecersizAdres(liste);
    if (hatali) ctx.addIssue({ code: "custom", message: `Geçerli bir e-posta girin: ${hatali}` });
  });

/** Gönderim penceresi. Konu boş → şablondaki konu. */
export const epostaGonderSchema = z.object({
  IDEpostaSablon: z.string(),
  Alici: adresListesi(true),
  Cc: adresListesi(false),
  Konu: metin(300),
  Mesaj: metin(5000),
});

export type EpostaGonderForm = z.infer<typeof epostaGonderSchema>;

/** Şablon düzenleme (şablon ekranı). */
export const epostaSablonSchema = z.object({
  Ad: z.string().trim().min(1, "Şablon adı zorunludur.").max(100, "En fazla 100 karakter."),
  Konu: z.string().trim().min(1, "Konu zorunludur.").max(300, "En fazla 300 karakter."),
  Govde: z.string().trim().min(1, "Şablon gövdesi zorunludur."),
  CerceveKullan: z.boolean(),
  Aktif: z.boolean(),
});

export type EpostaSablonForm = z.infer<typeof epostaSablonSchema>;

/** Otomasyon kuralı. Gün + yön (bitişten önce / sonra) → GunFarki. Şablon "0" → varsayılan. */
export const epostaOtomasyonSchema = z.object({
  Ad: z.string().trim().min(1, "Kural adı zorunludur.").max(100, "En fazla 100 karakter."),
  Gun: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, "0-365 arası gün girin.")
    .refine((v) => Number(v) <= 365, "En fazla 365 gün."),
  Yon: z.enum(["once", "sonra"]),
  IDEpostaSablon: z.string(),
  Aktif: z.boolean(),
});

export type EpostaOtomasyonForm = z.infer<typeof epostaOtomasyonSchema>;
