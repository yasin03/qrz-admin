// SMTP bağlantısı (nodemailer). Ayarlar .env'den okunur, DB'de tutulmaz.
// Sağlayıcı değişirse (ör. Amazon SES / Postmark) sadece burası değişir.
// Sadece sunucuda kullanılır.

import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

/** SMTP_HOST tanımlı mı. Değilse geliştirmede mailler konsola yazılır. */
export const smtpAyarliMi = () => !!process.env.SMTP_HOST?.trim();

/** Varsayılan gönderen ("QR Zaman <info@qrzaman.com.tr>"). */
export const varsayilanGonderen = () => process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || "";

/** Tüm giden maillerin arşiv kopyası (isteğe bağlı). */
export const arsivBcc = () => process.env.SMTP_BCC?.trim() || null;

export function smtp(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      // 465 doğrudan SSL; 587 STARTTLS (şifrelemesiz devam etmesin diye requireTLS).
      secure: port === 465,
      requireTLS: port !== 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
      // Kullanıcı istek içinde bekliyor; sunucu cevap vermezse sonsuza kadar asılı kalmasın.
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 30_000,
    });
  }
  return transporter;
}
