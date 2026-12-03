/* ------------------------------------------------------------------ */
/* CRM — raporlar (/crm/raporlar)                                      */
/* SP'ler: /sql/crm_rapor.sql · API: /api/crm-rapor                    */
/* Dönem: Baslangic – Bitis ("yyyy-MM-dd", ikisi de dahil).            */
/* Tutarlar TL. "Onceki*" alanları hemen önceki eşit uzunluktaki dönem.*/
/* ------------------------------------------------------------------ */

import type { DbId } from "@/modules/crm/types/kisiler";
import type {
  CrmFinansSatisRow,
  CrmTahsilatRow,
  OdemeDurumu,
  TahsilatOdemeSekli,
} from "@/modules/crm/types/finans";
import type { CrmSatisRow, SatisDonemDurumu, SatisTipi } from "@/modules/crm/types/satis";
import type { TeklifRow } from "@/modules/crm/types/teklif";

export type { DbId };

export type CrmRaporDonem = {
  Baslangic: string;
  Bitis: string;
};

/** Aylık serilerde ortak ay anahtarı. Dönemdeki her ay (boş aylar dahil) gelir. */
export type CrmRaporAy = {
  Yil: number;
  /** 1-12 */
  Ay: number;
};

/* ------------------------------------------------------------------ */
/* Satış raporu                                                        */
/* ------------------------------------------------------------------ */

export type CrmRaporSatisOzet = {
  /** Geçerli satışlar. */
  CiroTL: number;
  SatisSayisi: number;
  MusteriSayisi: number;
  OncekiCiroTL: number;
  OncekiSatisSayisi: number;
  /** Satış tarihi dönemde olan iptaller. */
  IptalSayisi: number;
  IptalTL: number;
  /** Bitişi dönemde olan abonelikler ve bunlardan yenilenenler. */
  BitenAbonelikSayisi: number;
  YenilenenAbonelikSayisi: number;
};

export type CrmRaporSatisAylikRow = CrmRaporAy & {
  TekSeferlikTL: number;
  AylikAbonelikTL: number;
  YillikAbonelikTL: number;
};

export type CrmRaporSatisciRow = {
  IDKullanici: DbId;
  Ad: string | null;
  SatisSayisi: number;
  CiroTL: number;
};

export type CrmRaporMusteriRow = {
  IDCrmKisi: DbId;
  KisiAdi: string | null;
  SatisSayisi: number;
  CiroTL: number;
};

/** SELECT_SATIS cevabı. */
export type CrmRaporSatis = {
  Ozet: CrmRaporSatisOzet | null;
  Aylik: CrmRaporSatisAylikRow[];
  Satiscilar: CrmRaporSatisciRow[];
  /** Ciroya göre ilk 10. */
  Musteriler: CrmRaporMusteriRow[];
  /** Boş neden "Belirtilmemiş" olarak gelir. */
  IptalNedenleri: { IptalNedeni: string; Sayi: number }[];
  /** Dönemdeki tüm satışlar (iptaller dahil). */
  Satislar: CrmSatisRow[];
};

/* ------------------------------------------------------------------ */
/* Teklif raporu                                                       */
/* ------------------------------------------------------------------ */

export type CrmRaporTeklifOzet = {
  /** Revize edilenler hariç. */
  Sayi: number;
  ToplamTL: number;
  TaslakSayisi: number;
  /** Gönderildi, yanıt bekleniyor. */
  BekleyenSayisi: number;
  KabulSayisi: number;
  KabulTL: number;
  RedSayisi: number;
  RedTL: number;
  IptalSayisi: number;
  SatisaDonusenSayisi: number;
  /** Gönderimden yanıta ortalama gün (kabul/red). Yanıt yoksa null. */
  OrtalamaYanitGun: number | null;
  OncekiSayi: number;
  OncekiKabulSayisi: number;
  OncekiRedSayisi: number;
};

export type CrmRaporTeklifAylikRow = CrmRaporAy & {
  Olusturulan: number;
  Kabul: number;
  Red: number;
};

export type CrmRaporHazirlayanRow = {
  IDKullanici: DbId;
  Ad: string | null;
  Sayi: number;
  KabulSayisi: number;
  RedSayisi: number;
  KabulTL: number;
};

/** SELECT_TEKLIF cevabı. */
export type CrmRaporTeklif = {
  Ozet: CrmRaporTeklifOzet | null;
  Aylik: CrmRaporTeklifAylikRow[];
  Hazirlayanlar: CrmRaporHazirlayanRow[];
  /** Boş neden "Belirtilmemiş" olarak gelir. */
  RedNedenleri: { RedNedeni: string; Sayi: number }[];
  Teklifler: TeklifRow[];
};

/* ------------------------------------------------------------------ */
/* Paket bitiş raporu (dönem almaz)                                    */
/* ------------------------------------------------------------------ */

/** CrmRapor_SELECT_PaketBitis satırı: yenilenmemiş geçerli abonelik. */
export type CrmRaporPaketRow = {
  IDCrmSatis: DbId;
  /** Satışın ait olduğu şirket (tüm şirketler görünümünde farklı olabilir). */
  IDSirket: DbId;
  SirketAdi: string | null;
  IDCrmKisi: DbId;
  SatisNo: string;
  /** 2 Aylık, 3 Yıllık */
  SatisTipi: SatisTipi;
  /** Paket adı. */
  Konu: string;
  BaslangicTarihi: string;
  BitisTarihi: string;
  /** Bitişe kalan gün; bugün 0, geçmişse eksi. */
  KalanGun: number;
  DonemDurumu: SatisDonemDurumu | null;
  GenelToplamTL: number;
  KisiAdi: string | null;
  YetkiliKisi: string | null;
  CepTelefon: string | null;
  YetkiliKisiTel: string | null;
  YetkiliKisiEPostaAdresi: string | null;
  /** Satışı yapan. */
  Ad: string | null;
  /** Satışın ödenmemiş kısmı (TL). */
  KalanTL: number;
  OdemeDurumu: OdemeDurumu | null;
};

export type CrmRaporPaketFiltre = {
  /** Süresi dolanlardan en fazla kaç gün öncesi; null → hepsi. */
  GecmisGun: number | null;
  /** true → CRM verisi olan tüm şirketler (sadece ADMIN; değilse API 403 döner). */
  TumSirketler?: boolean;
};

/* ------------------------------------------------------------------ */
/* Tahsilat ve alacak raporu                                           */
/* ------------------------------------------------------------------ */

/** Alacak yaşı (satış tarihinden bugüne): 1 → 0–30, 2 → 31–60, 3 → 61–90, 4 → 90+ gün. */
export type CrmRaporYasAraligi = 1 | 2 | 3 | 4;

export type CrmRaporTahsilatOzet = {
  /** Dönemdeki tahsilatlar (tahsilat günü kuruyla). */
  TahsilatTL: number;
  /** Dönemdeki iadeler, pozitif. */
  IadeTL: number;
  NetTahsilatTL: number;
  TahsilatSayisi: number;
  OncekiNetTahsilatTL: number;
  /** Dönemde yapılan geçerli satışlar ve bunlardan bugüne kadar tahsil edilen. */
  DonemSatisTL: number;
  DonemSatisTahsilEdilenTL: number;
  /** Bugün: kalanı olan geçerli satışlar (satış kuruyla). */
  ToplamAlacakTL: number;
  AcikSatisSayisi: number;
};

export type CrmRaporTahsilatAylikRow = CrmRaporAy & {
  CiroTL: number;
  NetTahsilatTL: number;
};

export type CrmRaporOdemeSekliRow = {
  OdemeSekli: TahsilatOdemeSekli;
  Sayi: number;
  TutarTL: number;
};

/** Her zaman dört satır (boş aralık 0). */
export type CrmRaporYaslandirmaRow = {
  Aralik: CrmRaporYasAraligi;
  Sayi: number;
  KalanTL: number;
};

/** Açık alacak: vCrmFinansSatis satırı + TL toplam ve yaş. */
export type CrmRaporAlacakRow = CrmFinansSatisRow & {
  GenelToplamTL: number;
  /** Satış tarihinden bugüne gün (ileri tarihli satışta 0). */
  GunSayisi: number;
  Aralik: CrmRaporYasAraligi;
};

/** SELECT_TAHSILAT cevabı. */
export type CrmRaporTahsilat = {
  Ozet: CrmRaporTahsilatOzet | null;
  Aylik: CrmRaporTahsilatAylikRow[];
  OdemeSekilleri: CrmRaporOdemeSekliRow[];
  Yaslandirma: CrmRaporYaslandirmaRow[];
  /** En eski önce. */
  Alacaklar: CrmRaporAlacakRow[];
  /** Dönemdeki tahsilat ve iadeler. */
  Tahsilatlar: CrmTahsilatRow[];
};
