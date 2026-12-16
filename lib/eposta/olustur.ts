// Gönderilecek maili oluşturur: olayın şablonunu (ve çerçeveyi) DB'den alır,
// değişkenleri doldurur. Gönderim penceresindeki önizleme, gerçek gönderim ve
// şablon ekranındaki önizleme / test maili aynı yolu kullanır.
// Sadece sunucuda kullanılır.

import { ExecuteQueryRecordsets } from "@/lib/db";
import { exec, ilk, sqlInt, sqlStr } from "@/lib/sql";

import { ortakVeri, type EpostaOlayKodu } from "./olaylar";
import { mesajHtml, sablonDoldur, type DoldurulmusEposta, type SablonMetni } from "./sablon";

type DbDeger = string | number | null | undefined;

export type GonderimSablonu = SablonMetni & { IDEpostaSablon: number; Ad: string };

/**
 * Gönderimde kullanılacak şablon ve çerçeve (EpostaSablon_SELECT_Gonderim).
 * IDEpostaSablon boş → olayın varsayılanı. Aktif şablon yoksa SP 50003 fırlatır.
 */
export async function gonderimSablonu(IDSirket: DbDeger, olay: EpostaOlayKodu, IDEpostaSablon?: DbDeger) {
  const rs = await ExecuteQueryRecordsets(
    exec("EpostaSablon_SELECT_Gonderim", {
      IDSirket: sqlInt(IDSirket),
      OlayKodu: sqlStr(olay),
      IDEpostaSablon: sqlInt(IDEpostaSablon),
    }),
  );
  const s = ilk(rs);
  const sablon: GonderimSablonu = {
    IDEpostaSablon: s.IDEpostaSablon,
    Ad: s.Ad,
    Konu: s.Konu,
    Govde: s.Govde,
    CerceveKullan: !!s.CerceveKullan,
  };
  const cerceve: string | null = ilk(rs, 1)?.Govde ?? null;
  return { sablon, cerceve };
}

/** Gönderen kullanıcının adı ve e-postası (GonderenAdi, Reply-To, test maili alıcısı). */
export async function kullaniciEpostaBilgisi(IDKullanici: DbDeger) {
  const rs = await ExecuteQueryRecordsets(exec("Kullanici_SELECT_EpostaBilgi", { IDKullanici: sqlInt(IDKullanici) }));
  const k = ilk(rs);
  return {
    ad: (k?.Ad as string | null)?.trim() || (k?.KullaniciAdi as string | null)?.trim() || "",
    eposta: (k?.Email as string | null)?.trim() || null,
  };
}

export type EpostaOlusturGirdi = {
  IDSirket: DbDeger;
  olay: EpostaOlayKodu;
  IDEpostaSablon?: DbDeger;
  /** Olay işleyicisinin hazırladığı değişkenler. */
  veri: Record<string, unknown>;
  gonderenAdi: string;
  /** Kullanıcının yazdığı mesaj (düz metin; güvenli HTML'e çevrilir). */
  mesaj?: string | null;
  /** Kullanıcı konuyu değiştirdiyse o kullanılır (düz metin, değişken işlenmez). */
  konu?: string | null;
};

export type OlusturulmusEposta = DoldurulmusEposta & { IDEpostaSablon: number; SablonAdi: string };

export async function epostaOlustur(g: EpostaOlusturGirdi): Promise<OlusturulmusEposta> {
  const { sablon, cerceve } = await gonderimSablonu(g.IDSirket, g.olay, g.IDEpostaSablon);
  const veri = { ...ortakVeri(), ...g.veri, GonderenAdi: g.gonderenAdi, Mesaj: mesajHtml(g.mesaj) };
  const dolu = sablonDoldur(sablon, cerceve, veri);
  const elleKonu = g.konu?.replace(/\s+/g, " ").trim();
  return { ...dolu, konu: elleKonu || dolu.konu, IDEpostaSablon: sablon.IDEpostaSablon, SablonAdi: sablon.Ad };
}

/** Varsayılan çerçeve (şablon ekranındaki önizleme için). Yoksa null → çerçevesiz. */
export async function varsayilanCerceve(): Promise<string | null> {
  const rs = await ExecuteQueryRecordsets(exec("EpostaSablon_SELECT", { OlayKodu: sqlStr("CERCEVE") }));
  const satirlar = (rs[0] ?? []) as { Govde: string; Varsayilan: boolean }[];
  return satirlar.find((s) => s.Varsayilan)?.Govde ?? null;
}

/** Şablon ekranı: kaydedilmemiş şablonu örnek veriyle doldurur (çerçeve şablonu kendini sarmaz). */
export async function sablonOnizle(g: { olay: EpostaOlayKodu; sablon: SablonMetni; veri: Record<string, unknown> }) {
  const veri = { ...ortakVeri(), ...g.veri };
  if (g.olay === "CERCEVE") {
    return sablonDoldur({ ...g.sablon, Konu: g.sablon.Konu || "-", CerceveKullan: false }, null, veri);
  }
  return sablonDoldur(g.sablon, g.sablon.CerceveKullan ? await varsayilanCerceve() : null, veri);
}
