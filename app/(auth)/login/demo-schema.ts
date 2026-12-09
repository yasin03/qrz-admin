// Giriş sayfasındaki "Demo Talep Et" formu: istemci (react-hook-form) ve sunucu
// (Server Action) aynı şemayı kullanır. Alanlar qrz-web demo formuyla aynıdır;
// kayıt POST /api/web-form ile CRM'e Kontak olarak düşer (.claude/crm-ozellik/web-form.md).

import { z } from "zod";

export const PERSONEL_ARALIKLARI = [
  { value: "1-10", label: "1–10 personel" },
  { value: "11-50", label: "11–50 personel" },
  { value: "51-200", label: "51–200 personel" },
  { value: "201-500", label: "201–500 personel" },
  { value: "500+", label: "500'den fazla personel" },
] as const;

/** Honeypot: gerçek kullanıcı görmez, botlar doldurur. */
export const HONEYPOT_ALANI = "hp_x7";

const PHONE_PATTERN = /^[2-5]\d{9}$/;

export const demoTalepSchema = z.object({
  name: z.string().trim().min(1, "Zorunlu alan").max(120, "Çok uzun"),
  company: z.string().trim().min(1, "Zorunlu alan").max(120, "Çok uzun"),
  email: z
    .string()
    .trim()
    .min(1, "Zorunlu alan")
    .max(160, "Çok uzun")
    .pipe(z.email("Geçerli bir e-posta girin")),
  phone: z
    .string()
    .trim()
    .min(1, "Zorunlu alan")
    .refine(
      (v) => PHONE_PATTERN.test(v.replace(/\D/g, "")),
      "Geçerli bir telefon girin",
    ),
  employees: z.string().min(1, "Zorunlu alan"),
  province: z.string().regex(/^\d{3}$/, "Zorunlu alan"),
  message: z.string().trim().max(2000, "Çok uzun"),
  consent: z.boolean().refine((v) => v, "Devam etmek için onay vermelisiniz"),
  marketing: z.boolean(),
  [HONEYPOT_ALANI]: z.string(),
});

export type DemoTalepValues = z.infer<typeof demoTalepSchema>;

export const DEMO_TALEP_VARSAYILAN: DemoTalepValues = {
  name: "",
  company: "",
  email: "",
  phone: "",
  employees: "",
  province: "",
  message: "",
  consent: false,
  marketing: false,
  [HONEYPOT_ALANI]: "",
};
