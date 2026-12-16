/* ------------------------------------------------------------------ */
/* E-posta — şablonlar, gönderim penceresi, gönderim geçmişi           */
/* SP'ler: /sql/eposta.sql · API: /api/eposta                          */
/* Olay listesi ve değişkenler: lib/eposta/olaylar.ts                  */
/* Tarihler TR yerel saati ("yyyy-MM-ddTHH:mm:ss").                    */
/* ------------------------------------------------------------------ */

import type { EpostaOlayKodu } from "@/lib/eposta/olaylar";
import type { DbId } from "@/modules/core/types/takvim";

export type { DbId, EpostaOlayKodu };

/** vEpostaSablon satırı (sistem şablonu, IDSirket NULL). */
export type EpostaSablonRow = {
  IDEpostaSablon: DbId;
  IDSirket: DbId | null;
  OlayKodu: EpostaOlayKodu;
  Ad: string;
  Konu: string;
  Govde: string;
  CerceveKullan: boolean;
  Varsayilan: boolean;
  Aktif: boolean;
  IDKullanici: DbId | null;
  GuncelleyenAdi: string | null;
  OlusturmaTarihi: string;
  GuncellemeTarihi: string | null;
  /** Bu şablonla yapılmış gönderim sayısı. */
  GonderimSayisi: number;
};

/** Şablon formu (ekle / güncelle ortak). */
export type EpostaSablonAlanlari = {
  Ad: string;
  Konu: string;
  Govde: string;
  CerceveKullan: boolean;
  Aktif: boolean;
};

export type EpostaSablonKaydetParams = EpostaSablonAlanlari & { OlayKodu: EpostaOlayKodu };
export type EpostaSablonGuncelleParams = EpostaSablonAlanlari & { IDEpostaSablon: DbId };
export type EpostaSablonInsertResponse = { IDEpostaSablon: DbId | null };

/** Şablon ekranı önizlemesi (örnek veriyle; kaydedilmemiş metin). */
export type EpostaSablonOnizlemeParams = Pick<EpostaSablonAlanlari, "Konu" | "Govde" | "CerceveKullan"> & {
  OlayKodu: EpostaOlayKodu;
  IDEpostaSablon?: DbId | null;
};

export type EpostaSablonOnizleme = {
  Konu: string;
  Html: string;
  /** Şablonda kullanılan ama olayda olmayan değişkenler. */
  BilinmeyenDegiskenler: string[];
};

/* ------------------------------------------------------------------ */
/* Gönderim penceresi                                                  */
/* ------------------------------------------------------------------ */

/**
 * Olayın kaynak parametreleri:
 * TEKLIF_GONDER → { IDCrmTeklif }, HESAP_EKSTRESI → { IDCrmKisi, Baslangic, Bitis }
 * (tarihler "yyyy-MM-dd", boş → sınırsız).
 */
export type EpostaParametreler = Record<string, string | number | null>;

export type EpostaKaynak = {
  OlayKodu: EpostaOlayKodu;
  Parametreler: EpostaParametreler;
};

export type EpostaGonderimHazirlik = {
  VarsayilanAlici: string | null;
  EkAdlari: string[];
  /** Olayın aktif şablonları (varsayılan işaretli). */
  Sablonlar: { IDEpostaSablon: DbId; Ad: string; Varsayilan: boolean }[];
};

export type EpostaGonderimOnizlemeParams = EpostaKaynak & {
  /** Boş → olayın varsayılan şablonu. */
  IDEpostaSablon?: DbId | null;
  Mesaj?: string | null;
};

export type EpostaGonderimOnizleme = { Konu: string; Html: string; SablonAdi: string };

export type EpostaGonderParams = EpostaGonderimOnizlemeParams & {
  /** Virgülle ayrılmış adresler. */
  Alici: string;
  Cc?: string | null;
  /** Boş → şablondan. */
  Konu?: string | null;
};

export type EpostaGonderResponse = { IDEpostaLog: DbId | null };

/* ------------------------------------------------------------------ */
/* Gönderim geçmişi                                                    */
/* ------------------------------------------------------------------ */

/** 1 Gönderiliyor, 2 Gönderildi, 3 Hata */
export type EpostaLogDurum = 1 | 2 | 3;

/** vEpostaLog satırı. */
export type EpostaLogRow = {
  IDEpostaLog: DbId;
  IDKullanici: DbId | null;
  GonderenKullaniciAdi: string | null;
  OlayKodu: EpostaOlayKodu;
  IDEpostaSablon: DbId | null;
  SablonAdi: string | null;
  Kaynak: string | null;
  KaynakID: DbId | null;
  Alici: string;
  Cc: string | null;
  Konu: string;
  /** JSON: ek dosya adları. */
  EkBilgi: string | null;
  Durum: EpostaLogDurum;
  Hata: string | null;
  OlusturmaTarihi: string;
  GonderimTarihi: string | null;
};

/** Gönderim geçmişi hangi kaydın: "CrmTeklif" + IDCrmTeklif, "CrmKisi" + IDCrmKisi. */
export type EpostaLogFiltre = { Kaynak: string; KaynakID: DbId };
