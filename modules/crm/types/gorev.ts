/* ------------------------------------------------------------------ */
/* CRM — görevler (projeler, görevler, checklist, yorumlar, belgeler)  */
/* SP'ler: /sql/crm_gorev.sql · API: /api/gorev                        */
/* Görevler CRM kişisine bağlı değildir: ekibin genel proje görevleri. */
/* Tarihler TR yerel saat ("yyyy-MM-ddTHH:mm:ss", Z yok sayılır).       */
/* Sorumlular / Maddeler DB'de JSON kolondur; route diziye çevirir.     */
/* ------------------------------------------------------------------ */

import type { AjandaHatirlatmaKanal, DbId } from "@/modules/core/types/takvim";

export type { DbId };

/** 0 Aktif, 1 Arşiv */
export type CrmProjeDurum = 0 | 1;

/** 0 Yapılacak, 1 Devam ediyor, 2 Test, 3 Tamamlandı, 4 İptal */
export type CrmGorevDurum = 0 | 1 | 2 | 3 | 4;

/** 1 Düşük, 2 Orta, 3 Yüksek */
export type CrmGorevOncelik = 1 | 2 | 3;

/** 1 Bana atananlar, 2 Oluşturduklarım (boş → tümü) */
export type CrmGorevKapsam = 1 | 2;

/** 1 Yorum, 2 Sistem (durum değişikliği satırı) */
export type CrmGorevYorumTip = 1 | 2;

/* ------------------------------------------------------------------ */
/* Proje                                                               */
/* ------------------------------------------------------------------ */

/** vCrmProje satırı (sayaçlar dahil). */
export type CrmProjeRow = {
  IDCrmProje: DbId;
  IDSirket: DbId;
  ProjeAdi: string;
  Aciklama: string | null;
  /** "#RRGGBB" */
  Renk: string | null;
  Durum: CrmProjeDurum;
  GorevSayisi: number;
  /** Durum 0/1/2 */
  AcikGorevSayisi: number;
  GecikmisGorevSayisi: number;
  TamamlananGorevSayisi: number;
  /** Oluşturan */
  IDKullanici: DbId;
  Ad: string | null;
  KullaniciAdi: string | null;
  OlusturmaTarihi: string;
  GuncellemeTarihi: string | null;
};

/** Proje formu (ekle / güncelle ortak). */
export type CrmProjeAlanlari = {
  Ad: string;
  Aciklama: string | null;
  Renk: string | null;
};

export type CrmProjeGuncelleParams = CrmProjeAlanlari & { IDCrmProje: DbId };

export type CrmProjeInsertResponse = { IDCrmProje: DbId | null };

/* ------------------------------------------------------------------ */
/* Görev                                                               */
/* ------------------------------------------------------------------ */

export type CrmGorevSorumlu = { IDKullanici: DbId; Ad: string | null };

/** Checklist maddesi (CrmGorev.Maddeler JSON'u). */
export type CrmGorevMadde = { Metin: string; Tamam: boolean };

/** vCrmGorev satırı (CrmGorev_SELECT). */
export type CrmGorevRow = {
  IDCrmGorev: DbId;
  IDSirket: DbId;
  IDCrmProje: DbId;
  ProjeAdi: string;
  ProjeRenk: string | null;
  ProjeDurum: CrmProjeDurum;
  Baslik: string;
  Aciklama: string | null;
  Durum: CrmGorevDurum;
  Oncelik: CrmGorevOncelik;
  /** Saatsiz görevde saat 00:00. */
  SonTarih: string | null;
  SaatVar: boolean;
  /** Sorumlu IDKullanici listesi. */
  Sorumlular: number[];
  /** Sorumlular adlarıyla (ada göre sıralı). */
  SorumluListesi: CrmGorevSorumlu[];
  Maddeler: CrmGorevMadde[];
  MaddeSayisi: number;
  TamamlananMaddeSayisi: number;
  /** Sadece kullanıcı yorumları (sistem satırları hariç). */
  YorumSayisi: number;
  DosyaSayisi: number;
  /** Açık (0/1/2) ve son tarih geçmiş. Saatsiz görev gün bitene kadar gecikmiş sayılmaz. */
  Gecikmis: boolean;
  IDAjanda: DbId | null;
  /** Takvim kaydı duruyor (takvimden silinmediyse). */
  AjandadaVar: boolean;
  /** Takvim sahibinin hatırlatma ayarı (form için). */
  HatirlatmaDakika: number | null;
  HatirlatmaKanal: AjandaHatirlatmaKanal | null;
  TamamlanmaTarihi: string | null;
  IDKullaniciTamamlayan: DbId | null;
  TamamlayanAd: string | null;
  /** Oluşturan */
  IDKullanici: DbId;
  Ad: string | null;
  KullaniciAdi: string | null;
  OlusturmaTarihi: string;
  GuncellemeTarihi: string | null;
};

/** Yorum ya da sistem satırı (eskiden yeniye). */
export type CrmGorevYorumRow = {
  IDCrmGorevYorum: DbId;
  IDCrmGorev: DbId;
  IDKullanici: DbId;
  /** Yazan / işlemi yapan */
  Ad: string | null;
  Tip: CrmGorevYorumTip;
  /** Sistem satırında "Devam ediyor → Test". Sadece belge gönderilen yorumda null. */
  Metin: string | null;
  OlusturmaTarihi: string;
  GuncellemeTarihi: string | null;
};

/** Belgenin meta verisi (içerik yok — gorevService.dosya ile alınır). */
export type CrmGorevDosyaRow = {
  IDCrmGorevDosya: DbId;
  IDCrmGorev: DbId;
  /** null → görevin kendi eki */
  IDCrmGorevYorum: DbId | null;
  /** Yükleyen */
  IDKullanici: DbId;
  Ad: string | null;
  DosyaAdi: string;
  MimeTipi: string;
  /** Bayt */
  Boyut: number;
  OlusturmaTarihi: string;
};

/** Görev detayı: görev + yorumlar + belge meta verileri. */
export type CrmGorevDetay = CrmGorevRow & {
  Yorumlar: CrmGorevYorumRow[];
  Dosyalar: CrmGorevDosyaRow[];
};

/** Belgenin içeriği (SELECT_DOSYA). */
export type CrmGorevDosyaIcerik = {
  IDCrmGorevDosya: DbId;
  IDCrmGorev: DbId;
  DosyaAdi: string;
  MimeTipi: string;
  Boyut: number;
  /** "data:" öneki olmadan */
  Base64: string;
};

/** Yüklenecek belge (gönderim öncesi, tarayıcıda okunmuş). */
export type CrmGorevYeniDosya = {
  DosyaAdi: string;
  MimeTipi: string;
  /** Bayt (sınır kontrolü ve gösterim için; API'ye gönderilmez). */
  Boyut: number;
  /** "data:" öneki olmadan */
  Base64: string;
};

/* ------------------------------------------------------------------ */
/* Parametreler                                                        */
/* ------------------------------------------------------------------ */

/** Görev formu alanları (ekle / güncelle ortak). */
export type CrmGorevAlanlari = {
  IDCrmProje: DbId;
  Baslik: string;
  Aciklama: string | null;
  Oncelik: CrmGorevOncelik;
  SonTarih: Date | null;
  SaatVar: boolean;
  Sorumlular: number[];
  /** Son tarih zorunlu; takvim kaydı açılır / güncellenir. false → takvimden kaldırılır. */
  AjandayaEkle: boolean;
  /** null → hatırlatma yok */
  HatirlatmaDakika: number | null;
  HatirlatmaKanal: AjandaHatirlatmaKanal | null;
};

export type CrmGorevKaydetParams = CrmGorevAlanlari & {
  Maddeler: CrmGorevMadde[];
  Dosyalar: CrmGorevYeniDosya[];
};

export type CrmGorevGuncelleParams = CrmGorevAlanlari & { IDCrmGorev: DbId };

export type CrmGorevInsertResponse = { IDCrmGorev: DbId | null; IDAjanda: DbId | null };

/** Boş → şirketin tüm görevleri. */
export type CrmGorevListeFiltre = {
  /** null → tüm projeler */
  IDCrmProje?: DbId | null;
  /** null → tümü */
  Kapsam?: CrmGorevKapsam | null;
};

export type CrmGorevDurumParams = { IDCrmGorev: DbId; Durum: CrmGorevDurum };

export type CrmGorevMaddelerParams = { IDCrmGorev: DbId; Maddeler: CrmGorevMadde[] };

export type CrmGorevYorumKaydetParams = {
  IDCrmGorev: DbId;
  Metin: string | null;
  Dosyalar: CrmGorevYeniDosya[];
};

export type CrmGorevYorumGuncelleParams = { IDCrmGorevYorum: DbId; Metin: string | null };

export type CrmGorevDosyaKaydetParams = { IDCrmGorev: DbId; Dosyalar: CrmGorevYeniDosya[] };
