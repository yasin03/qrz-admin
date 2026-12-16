// Şablon doldurma: Mustache ile değişkenler yerleştirilir, gövde çerçeveye
// konur, CSS inline'a çevrilir (mail istemcileri <style>'ı güvenilir
// desteklemiyor) ve düz metin karşılığı üretilir. Sadece sunucuda kullanılır.

import juice from "juice";
import Mustache from "mustache";

export type SablonMetni = {
  Konu: string;
  Govde: string;
  CerceveKullan: boolean;
};

export type DoldurulmusEposta = {
  konu: string;
  html: string;
  metin: string;
};

const escapeYok = (v: unknown) => String(v);

/** Konu düz metindir: HTML-escape yapılmaz (& → &amp; olmasın), satır sonu kalmaz. */
export function konuDoldur(sablon: string, veri: Record<string, unknown>) {
  return Mustache.render(sablon, veri, {}, { escape: escapeYok }).replace(/\s+/g, " ").trim();
}

/**
 * Şablonu doldurur. Çerçeve verilirse ve şablon çerçeve kullanıyorsa gövde
 * çerçevenin {{{icerik}}} yerine konur.
 */
export function sablonDoldur(
  sablon: SablonMetni,
  cerceve: string | null,
  veri: Record<string, unknown>,
): DoldurulmusEposta {
  const govde = Mustache.render(sablon.Govde, veri);
  const tamHtml =
    sablon.CerceveKullan && cerceve ? Mustache.render(cerceve, { ...veri, icerik: govde }) : govde;

  let html = tamHtml;
  try {
    html = juice(tamHtml);
  } catch {
    // Bozuk CSS gönderimi engellemesin; inline'sız gönderilir.
  }

  return { konu: konuDoldur(sablon.Konu, veri), html, metin: htmlDenMetin(html) };
}

/** Kullanıcının yazdığı mesaj → güvenli HTML (escape + satır sonları <br>). */
export function mesajHtml(metin: string | null | undefined) {
  const temiz = String(metin ?? "").trim();
  if (!temiz) return "";
  return Mustache.escape(temiz).replace(/\r?\n/g, "<br>");
}

const HTML_VARLIK: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&#x2F;": "/",
  "&#x60;": "`",
  "&#x3D;": "=",
  "&middot;": "·",
  "&copy;": "©",
};

/** HTML → düz metin (text/plain karşılığı; spam filtreleri ve metin istemcileri için). */
export function htmlDenMetin(html: string) {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, "\n")
    .replace(/<\/td>/gi, "\t")
    .replace(/<a\s[^>]*href="mailto:[^"]*"[^>]*>([\s\S]*?)<\/a>/gi, "$1")
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, "$2 ($1)")
    .replace(/<[^>]+>/g, "")
    .replace(/&[#\w]+;/g, (v) => HTML_VARLIK[v] ?? v)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\t+/g, "  ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
