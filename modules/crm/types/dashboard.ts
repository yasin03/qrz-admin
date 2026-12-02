/* ------------------------------------------------------------------ */
/* CRM — dashboard (/crm)                                              */
/* SP: /sql/crm_dashboard.sql (CrmDashboard_SELECT_Ozet)               */
/* API: /api/crm-dashboard (SELECT_OZET)                               */
/* Tutarlar TL; tarih-saat alanları TR yerel saat (Z yok sayılır),     */
/* gün alanları "yyyy-MM-dd".                                          */
/* ------------------------------------------------------------------ */

import type { CrmGorevDurum, CrmGorevOncelik } from "@/modules/crm/types/gorev";
import type { CrmKisiTip, DbId } from "@/modules/crm/types/kisiler";
import type { SatisTipi } from "@/modules/crm/types/satis";
import type { TeklifDurum } from "@/modules/crm/types/teklif";

export type { DbId };

/** Result set 1 (tek satır). */
export type CrmDashboardKpi = {
  BuAyCiroTL: number;
  BuAySatisSayisi: number;
  /** Geçen ayın 1'inden bugünün geçen aydaki karşılığına kadar (adil karşılaştırma). */
  GecenAyAyniDonemCiroTL: number;
  BuAyTahsilatTL: number;
  ToplamAlacakTL: number;
  OdenmemisSatisSayisi: number;
  /** Gönderilmiş, yanıt bekleyen. */
  AcikTeklifSayisi: number;
  AcikTeklifTL: number;
  TaslakTeklifSayisi: number;
  /** Son 90 günde yanıtlanan (YanitTarihi). */
  Kabul90Sayisi: number;
  Red90Sayisi: number;
  /** Bu ay eklenen tüm kişiler (kontak + müşteri). */
  YeniKontakSayisi: number;
  /** Bu ay müşteriye dönüşen. */
  YeniMusteriSayisi: number;
  /** Dönemi devam eden abonelikler. */
  AktifAbonelikSayisi: number;
  /** Aktif aboneliklerin aylık karşılığı (yıllık / 12). */
  AylikTekrarlayanGelirTL: number;
};

/** Result set 2: son 6 ay, eskiden yeniye. */
export type CrmDashboardAylikRow = {
  Yil: number;
  /** 1-12 */
  Ay: number;
  CiroTL: number;
  /** Net (iadeler düşülmüş). */
  TahsilatTL: number;
};

/** Result set 3: bugün sonuna kadar planlanmış randevular (gecikmişler dahil). */
export type CrmDashboardRandevuRow = {
  IDCrmAktivite: DbId;
  IDCrmKisi: DbId;
  Tarih: string;
  Konu: string | null;
  GorusmeAraci: string | null;
  KisiAdi: string | null;
  KisiTip: CrmKisiTip;
  /** Randevu sahibi. */
  Ad: string | null;
  Gecikmis: boolean;
};

/** Result set 4: bana atanan, açık; gecikmiş ya da son tarihi 3 gün içinde. */
export type CrmDashboardGorevRow = {
  IDCrmGorev: DbId;
  Baslik: string;
  ProjeAdi: string;
  ProjeRenk: string | null;
  Durum: CrmGorevDurum;
  Oncelik: CrmGorevOncelik;
  SonTarih: string;
  SaatVar: boolean;
  Gecikmis: boolean;
};

/** Result set 5: gönderilmiş; süresi dolmuş ya da 7 gün içinde dolacak. */
export type CrmDashboardTeklifRow = {
  IDCrmTeklif: DbId;
  TeklifNoTam: string;
  KisiAdi: string | null;
  Konu: string;
  GecerlilikTarihi: string;
  GenelToplamTL: number;
  SuresiDoldu: boolean;
};

/** Result set 6: yenilenmemiş abonelik, bitişi 30 gün içinde ya da geçmiş. */
export type CrmDashboardYenilemeRow = {
  IDCrmSatis: DbId;
  SatisNo: string;
  KisiAdi: string | null;
  Konu: string;
  SatisTipi: SatisTipi;
  BitisTarihi: string;
  /** Geçmişse eksi. */
  YenilemeGunKalan: number;
  GenelToplamTL: number;
};

/** Result set 7: bakiyesi en yüksek 5 müşteri. */
export type CrmDashboardBorcluRow = {
  IDCrmKisi: DbId;
  KisiAdi: string | null;
  BakiyeTL: number;
  AcikSatisSayisi: number;
  SonTahsilatTarihi: string | null;
};

/** Result set 8: aktif müşteri, 60 gündür görüşme ve bekleyen randevu yok. */
export type CrmDashboardGorusulmeyenRow = {
  IDCrmKisi: DbId;
  KisiAdi: string | null;
  /** Hiç görüşme yoksa null (müşteri olma tarihi esas alınır). */
  SonGorusmeTarihi: string | null;
  MusteriOlmaTarihi: string | null;
};

/** Result set 9: son 90 günün teklifleri duruma göre (revize edilenler hariç). */
export type CrmDashboardTeklifDurumRow = {
  Durum: TeklifDurum;
  Sayi: number;
  ToplamTL: number;
};

/** SELECT_OZET cevabı. Kpi, SP sonuç dönmezse null. */
export type CrmDashboardOzet = {
  Kpi: CrmDashboardKpi | null;
  Aylik: CrmDashboardAylikRow[];
  Randevular: CrmDashboardRandevuRow[];
  Gorevler: CrmDashboardGorevRow[];
  Teklifler: CrmDashboardTeklifRow[];
  Yenilemeler: CrmDashboardYenilemeRow[];
  Borclular: CrmDashboardBorcluRow[];
  Gorusulmeyenler: CrmDashboardGorusulmeyenRow[];
  TeklifDurumlari: CrmDashboardTeklifDurumRow[];
};
