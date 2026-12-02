import { z } from "zod";

import type { CrmGorevYeniDosya } from "@/modules/crm/types/gorev";

export { SECILMEDI } from "@/modules/core/schemas/ajanda.schema";

const SAAT = /^\d{2}:\d{2}$/;
const GUN = /^\d{4}-\d{2}-\d{2}$/;
const RENK = /^#[0-9A-Fa-f]{6}$/;

/** Boş bırakılabilen, en fazla `max` karakterlik metin. */
const metin = (max: number) => z.string().trim().max(max, `En fazla ${max} karakter.`);

/* ---------------- Proje ---------------- */

export const projeSchema = z.object({
  Ad: z.string().trim().min(1, "Proje adı zorunludur.").max(100, "En fazla 100 karakter."),
  Aciklama: metin(1000),
  /** "#RRGGBB" ya da boş */
  Renk: z.string().refine((v) => !v || RENK.test(v), "Geçersiz renk."),
});

export type ProjeForm = z.infer<typeof projeSchema>;

/* ---------------- Görev ---------------- */

export const gorevSchema = z
  .object({
    IDCrmProje: z.string().min(1, "Proje seçin."),
    Baslik: z.string().trim().min(1, "Başlık zorunludur.").max(250, "En fazla 250 karakter."),
    Aciklama: metin(20000),
    /** "1" Düşük, "2" Orta, "3" Yüksek */
    Oncelik: z.enum(["1", "2", "3"]),
    /** "yyyy-MM-dd" ya da boş */
    SonTarih: z.string().refine((v) => !v || GUN.test(v), "Geçerli bir tarih girin."),
    /** "HH:mm" ya da boş (boş → sadece gün) */
    Saat: z.string().refine((v) => !v || SAAT.test(v), "Geçerli bir saat girin."),
    /** IDKullanici (string) listesi */
    Sorumlular: z.array(z.string()).min(1, "En az bir sorumlu seçin."),
    AjandayaEkle: z.boolean(),
    /** Dakika ya da SECILMEDI */
    HatirlatmaDakika: z.string(),
    HatirlatmaEposta: z.boolean(),
    /** Sadece yeni görevde (düzenlemede drawer'dan yönetilir). */
    Maddeler: z.array(z.object({ Metin: z.string(), Tamam: z.boolean() })),
    /** Sadece yeni görevde; tarayıcıda okunmuş belgeler. */
    Dosyalar: z.array(z.custom<CrmGorevYeniDosya>()),
  })
  .superRefine((v, ctx) => {
    if (v.Saat && !v.SonTarih) {
      ctx.addIssue({ code: "custom", path: ["SonTarih"], message: "Saat için tarih seçin." });
    }
    if (v.AjandayaEkle && !v.SonTarih) {
      ctx.addIssue({ code: "custom", path: ["SonTarih"], message: "Ajandaya eklemek için tarih seçin." });
    }
  });

export type GorevForm = z.infer<typeof gorevSchema>;
