// Olay işleyicisi sözleşmesi. Her olay (TEKLIF_GONDER, HESAP_EKSTRESI ...)
// kendi modülünde bir işleyici tanımlar (ör. modules/crm/eposta/teklif.ts):
// kaynağı DB'den okur, şablon değişkenlerini doldurur, eki üretir ve
// gönderimden sonra yapılacak işi (durum değişikliği, aktivite) yapar.
// Sadece sunucuda kullanılır.

import type { EpostaEki } from "./gonder";

export type IsleyiciBaglam = {
  /** Oturumdan. */
  IDSirket: string;
  IDKullanici: string;
  /** İstemciden gelen olay parametreleri (ör. { IDCrmTeklif }). İşleyici doğrular. */
  params: Record<string, unknown>;
};

export type HazirKaynak = {
  /** Gönderim geçmişinde kaydı bulmak için ("CrmTeklif", "CrmKisi"). */
  kaynak: string;
  kaynakId: string | number;
  /** Olayın şablon değişkenleri. Ortak değişkenler, GonderenAdi ve Mesaj ayrıca eklenir. */
  veri: Record<string, unknown>;
  /** Gönderim penceresinde alıcı alanına hazır gelen adres. */
  varsayilanAlici: string | null;
  /** Pencerede gösterilecek ek adları (PDF henüz üretilmeden). */
  ekAdlari: string[];
  /** Ekleri üretir. Sadece gerçek gönderimde çağrılır (önizlemede PDF üretilmez). */
  ekler: () => Promise<EpostaEki[]>;
  /** Gönderim başarılı olduktan sonra (ör. teklif durumu → Gönderildi, aktivite kaydı). */
  sonrasinda?: (alicilar: string[]) => Promise<void>;
};

export type EpostaIsleyici = {
  hazirla: (b: IsleyiciBaglam) => Promise<HazirKaynak>;
};
