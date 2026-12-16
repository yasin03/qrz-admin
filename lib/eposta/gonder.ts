// Gönderim: log'a yazar (Durum 1) → SMTP ile gönderir → sonucu log'a işler
// (2 Gönderildi / 3 Hata). Modüller bu fonksiyonu doğrudan değil, olay
// işleyicileri üzerinden (lib/eposta/isleyiciler.ts) çağırır.
//
// Next.js'e özel hiçbir şey import edilmez (next/server, oturum vb.):
// ileride ayrı bir süreçten (kuyruk) de aynı kod çağrılabilsin.
// Sadece sunucuda kullanılır.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { ExecuteQueryRecordsets } from "@/lib/db";
import { exec, ilk, sqlInt, sqlNStr, sqlStr } from "@/lib/sql";

import type { EpostaOlayKodu } from "./olaylar";
import { arsivBcc, smtp, smtpAyarliMi, varsayilanGonderen } from "./transport";

export type EpostaEki = {
  dosyaAdi: string;
  icerik: Buffer;
  contentType?: string;
};

export type EpostaGonderGirdi = {
  IDSirket: string | number | null;
  IDKullanici: string | number | null;
  olay: EpostaOlayKodu;
  IDEpostaSablon: string | number | null;
  /** Gönderim geçmişinde kaydı bulmak için ("CrmTeklif", "CrmKisi"). */
  kaynak: string | null;
  kaynakId: string | number | null;
  /** Otomatik gönderimde kural. Aynı kural + kayıt için ikinci gönderim DB'de reddedilir. */
  IDEpostaOtomasyon?: string | number | null;
  alici: string[];
  cc?: string[];
  yanitAdresi?: string | null;
  konu: string;
  html: string;
  metin: string;
  ekler?: EpostaEki[];
};

export type EpostaGonderSonuc = { IDEpostaLog: number | null; MessageId: string | null };

/** Gönderim yapılamadı (SMTP hatası, ayar eksik). Mesaj kullanıcıya gösterilebilir. */
export class EpostaGonderimHatasi extends Error {}

/** Otomatik gönderim zaten yapılmış / yapılıyor (UQ_EpostaLog_Otomasyon). Mail gönderilmedi. */
export class EpostaZatenGonderildi extends Error {}

// SQL Server unique ihlali (index / constraint).
const UNIQUE_HATA = [2601, 2627];

const LOGO_CID = "logo";
let logoCache: Buffer | null = null;

/** Çerçevedeki cid:logo için gömülü logo eki. Okunamazsa mail logosuz gider. */
async function logoEki() {
  try {
    logoCache ??= await readFile(path.join(process.cwd(), "public", "logos", "logo-pri.png"));
    return [{ filename: "logo.png", content: logoCache, cid: LOGO_CID, contentType: "image/png" }];
  } catch {
    return [];
  }
}

const liste = (a?: string[] | null) => (a?.length ? a.join(", ") : null);

export async function epostaGonder(g: EpostaGonderGirdi): Promise<EpostaGonderSonuc> {
  const gonderen = varsayilanGonderen();
  const bcc = arsivBcc();
  const ekler = g.ekler ?? [];

  const logRs = await ExecuteQueryRecordsets(
    exec("EpostaLog_INSERT", {
      IDEpostaOtomasyon: g.IDEpostaOtomasyon == null ? undefined : sqlInt(g.IDEpostaOtomasyon),
      IDSirket: sqlInt(g.IDSirket),
      IDKullanici: sqlInt(g.IDKullanici),
      OlayKodu: sqlStr(g.olay),
      IDEpostaSablon: sqlInt(g.IDEpostaSablon),
      Kaynak: sqlStr(g.kaynak),
      KaynakID: sqlInt(g.kaynakId),
      Gonderen: sqlNStr(gonderen),
      YanitAdresi: sqlNStr(g.yanitAdresi),
      Alici: sqlNStr(liste(g.alici)),
      Cc: sqlNStr(liste(g.cc)),
      Bcc: sqlNStr(bcc),
      Konu: sqlNStr(g.konu.slice(0, 300)),
      EkBilgi: sqlNStr(ekler.length ? JSON.stringify(ekler.map((e) => e.dosyaAdi)).slice(0, 1000) : null),
    }),
  ).catch((err) => {
    if (g.IDEpostaOtomasyon != null && UNIQUE_HATA.includes(err?.number)) {
      throw new EpostaZatenGonderildi("Bu hatırlatma zaten gönderilmiş.");
    }
    throw err;
  });
  const IDEpostaLog: number | null = ilk(logRs)?.IDEpostaLog ?? null;

  const sonucuYaz = (Durum: 2 | 3, ek: { Hata?: string; MessageId?: string | null }) =>
    ExecuteQueryRecordsets(
      exec("EpostaLog_UPDATE_Durum", {
        IDEpostaLog: sqlInt(IDEpostaLog),
        Durum: sqlInt(Durum),
        Hata: sqlNStr(ek.Hata),
        MessageId: sqlStr(ek.MessageId),
      }),
    ).catch((err) => console.error("E-posta log güncellenemedi:", err));

  if (!smtpAyarliMi()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(
        `[eposta] SMTP_HOST tanımlı değil, mail gönderilmedi (geliştirme).\nKime: ${liste(g.alici)}\nKonu: ${g.konu}\nEkler: ${ekler.map((e) => e.dosyaAdi).join(", ") || "-"}\n\n${g.metin}`,
      );
      await sonucuYaz(2, { MessageId: "konsol" });
      return { IDEpostaLog, MessageId: null };
    }
    await sonucuYaz(3, { Hata: "SMTP ayarı yok (SMTP_HOST)." });
    throw new EpostaGonderimHatasi("E-posta ayarları yapılmamış. Lütfen sistem yöneticisine bildirin.");
  }

  try {
    const bilgi = await smtp().sendMail({
      from: gonderen,
      to: g.alici,
      cc: g.cc?.length ? g.cc : undefined,
      bcc: bcc ?? undefined,
      replyTo: g.yanitAdresi || undefined,
      subject: g.konu,
      html: g.html,
      text: g.metin,
      attachments: [
        ...(g.html.includes(`cid:${LOGO_CID}`) ? await logoEki() : []),
        ...ekler.map((e) => ({ filename: e.dosyaAdi, content: e.icerik, contentType: e.contentType })),
      ],
    });
    await sonucuYaz(2, { MessageId: bilgi.messageId ?? null });
    return { IDEpostaLog, MessageId: bilgi.messageId ?? null };
  } catch (err) {
    const mesaj = err instanceof Error ? err.message : String(err);
    console.error("E-posta gönderilemedi:", err);
    await sonucuYaz(3, { Hata: mesaj });
    throw new EpostaGonderimHatasi(`E-posta gönderilemedi: ${smtpHataMetni(err)}`);
  }
}

/** Sık görülen SMTP hatalarını kullanıcının anlayacağı dile çevirir. */
function smtpHataMetni(err: unknown) {
  const e = err as { code?: string; responseCode?: number; message?: string };
  if (e.code === "EAUTH") return "SMTP kullanıcı adı veya şifresi hatalı.";
  if (e.code === "ECONNECTION" || e.code === "ETIMEDOUT" || e.code === "ESOCKET") {
    return "Mail sunucusuna bağlanılamadı.";
  }
  if (e.code === "EENVELOPE" || e.responseCode === 550 || e.responseCode === 553) {
    return "Alıcı adresi mail sunucusu tarafından reddedildi.";
  }
  return "Mail sunucusu isteği reddetti. Ayrıntı gönderim geçmişinde.";
}
