// E-posta olay kayıt defteri: hangi işlemler mail gönderebilir, şablonda
// hangi değişkenler kullanılabilir, örnek değerleri ne. Tarayıcıdan bağımsız
// (şablon ekranı değişken listesini ve önizlemeyi buradan alır).
//
// Metinler (konu, HTML gövde) DB'de (EpostaSablon) durur; burada sadece
// olayın "sözleşmesi" var. Yeni olay = buraya kayıt + sunucuda işleyici
// (lib/eposta/isleyiciler.ts) + seed şablon (sql/eposta.sql).
// Plan: .claude/eposta-yapilacaklar.md

import { YASAL } from "@/constants/yasal";

export const EPOSTA_OLAY_KODLARI = ["CERCEVE", "TEKLIF_GONDER", "HESAP_EKSTRESI", "YENILEME_HATIRLATMA"] as const;
export type EpostaOlayKodu = (typeof EPOSTA_OLAY_KODLARI)[number];

export type EpostaDegisken = {
  ad: string;
  aciklama: string;
  /** Şablon ekranındaki önizlemede ve test mailinde kullanılır. */
  ornek: string;
  /**
   * Değer zaten güvenli HTML'dir (kod üretir); şablonda `{{{ad}}}` ile
   * kullanılır. Diğerleri `{{ad}}` ile kullanılır ve HTML-escape edilir.
   */
  html?: boolean;
};

export type EpostaOlay = {
  kod: EpostaOlayKodu;
  ad: string;
  aciklama: string;
  /** Maile otomatik eklenen dosyalar (ekranda bilgi olarak). */
  ekler?: string;
  degiskenler: EpostaDegisken[];
};

/** Her şablonda (çerçeve dahil) kullanılabilen değişkenler. */
export const ORTAK_DEGISKENLER: EpostaDegisken[] = [
  { ad: "FirmaUnvani", aciklama: "Firma ünvanı", ornek: YASAL.SIRKET_UNVANI },
  { ad: "FirmaAdres", aciklama: "Firma adresi", ornek: YASAL.SIRKET_ADRES },
  { ad: "FirmaTelefon", aciklama: "Destek telefonu", ornek: YASAL.DESTEK_TELEFON },
  { ad: "FirmaEposta", aciklama: "Destek e-postası", ornek: YASAL.DESTEK_EPOSTA },
  { ad: "Yil", aciklama: "İçinde bulunulan yıl", ornek: String(new Date().getFullYear()) },
];

/** Ortak değişkenlerin gerçek değerleri (gönderimde her şablona eklenir). */
export function ortakVeri(): Record<string, string> {
  return {
    FirmaUnvani: YASAL.SIRKET_UNVANI,
    FirmaAdres: YASAL.SIRKET_ADRES,
    FirmaTelefon: YASAL.DESTEK_TELEFON,
    FirmaEposta: YASAL.DESTEK_EPOSTA,
    Yil: String(new Date().getFullYear()),
  };
}

const MESAJ: EpostaDegisken = {
  ad: "Mesaj",
  aciklama: "Gönderim penceresinde yazılan mesaj (satır sonları korunur). Boşsa şablondaki varsayılan metin kullanılabilir: {{#Mesaj}}...{{/Mesaj}} {{^Mesaj}}...{{/Mesaj}}",
  ornek: "Görüşmemizde konuştuğumuz teklifimizi ekte bulabilirsiniz.",
  html: true,
};

const GONDEREN: EpostaDegisken = {
  ad: "GonderenAdi",
  aciklama: "Maili gönderen kullanıcının adı",
  ornek: "Ayşe Demir",
};

export const EPOSTA_OLAYLARI: Record<EpostaOlayKodu, EpostaOlay> = {
  CERCEVE: {
    kod: "CERCEVE",
    ad: "Çerçeve",
    aciklama:
      "Diğer bütün şablonları saran ortak düzen (logo, alt bilgi). {{{icerik}}} şablonun gövdesinin geleceği yerdir. cid:logo gönderimde gömülü logo olur.",
    degiskenler: [
      {
        ad: "icerik",
        aciklama: "Şablonun gövdesi",
        ornek: "<p>Sayın Örnek Müşteri,</p><p>Bu bir önizleme metnidir.</p>",
        html: true,
      },
    ],
  },
  TEKLIF_GONDER: {
    kod: "TEKLIF_GONDER",
    ad: "Teklif e-postası",
    aciklama: "CRM → Teklifler → E-postayla Gönder",
    ekler: "Teklif PDF'i",
    degiskenler: [
      { ad: "KisiAdi", aciklama: "Müşteri / kontak adı (kurum varsa kurum)", ornek: "Örnek Teknoloji A.Ş." },
      { ad: "YetkiliAdi", aciklama: "Yetkili kişi", ornek: "Mehmet Kaya" },
      { ad: "TeklifNo", aciklama: "Teklif numarası (revizyon dahil)", ornek: "2026-0042-R1" },
      { ad: "TeklifKonu", aciklama: "Teklifin konusu", ornek: "QR Zaman yıllık lisans" },
      { ad: "TeklifTarihi", aciklama: "Teklif tarihi", ornek: "16.12.2026" },
      { ad: "GecerlilikTarihi", aciklama: "Geçerlilik tarihi (boş olabilir)", ornek: "31.12.2026" },
      { ad: "GenelToplam", aciklama: "Genel toplam (para birimiyle)", ornek: "₺ 48.000,00" },
      { ad: "HazirlayanAdi", aciklama: "Teklifi hazırlayan kullanıcı", ornek: "Ayşe Demir" },
      GONDEREN,
      MESAJ,
    ],
  },
  HESAP_EKSTRESI: {
    kod: "HESAP_EKSTRESI",
    ad: "Hesap ekstresi e-postası",
    aciklama: "CRM → Finans → Hesap Ekstresi → E-postayla Gönder",
    ekler: "Hesap ekstresi PDF'i",
    degiskenler: [
      { ad: "KisiAdi", aciklama: "Müşteri adı (kurum varsa kurum)", ornek: "Örnek Teknoloji A.Ş." },
      { ad: "YetkiliAdi", aciklama: "Yetkili kişi", ornek: "Mehmet Kaya" },
      { ad: "Donem", aciklama: "Ekstre dönemi", ornek: "01.01.2026 – 31.12.2026" },
      { ad: "Bakiye", aciklama: "Dönem sonu bakiyesi (para birimi başına)", ornek: "₺ 12.500,00 (Borç)" },
      { ad: "Tarih", aciklama: "Ekstrenin düzenlendiği gün", ornek: "16.12.2026" },
      GONDEREN,
      { ...MESAJ, ornek: "Kayıtlarınızla karşılaştırmanız için hesap ekstrenizi ekte bulabilirsiniz." },
    ],
  },
  YENILEME_HATIRLATMA: {
    kod: "YENILEME_HATIRLATMA",
    ad: "Abonelik yenileme hatırlatması",
    aciklama:
      "Otomatik: abonelik bitişine göre her gün sabah gönderilir (Sistem → E-posta Otomasyonları). Hangi gün hangi şablonun gideceği kurallardan seçilir.",
    degiskenler: [
      { ad: "MusteriAdi", aciklama: "Müşteri adı (kurum varsa kurum)", ornek: "Örnek Teknoloji A.Ş." },
      { ad: "YetkiliAdi", aciklama: "Yetkili kişi", ornek: "Mehmet Kaya" },
      { ad: "PaketAdi", aciklama: "Satışın konusu (abonelik / paket adı)", ornek: "QR Zaman Profesyonel" },
      { ad: "AbonelikNo", aciklama: "Satış numarası", ornek: "S2026-0042" },
      { ad: "AbonelikTipi", aciklama: "Aylık / Yıllık abonelik", ornek: "Yıllık abonelik" },
      { ad: "BaslangicTarihi", aciklama: "Abonelik başlangıcı", ornek: "16.12.2025" },
      { ad: "BitisTarihi", aciklama: "Abonelik bitişi", ornek: "15.01.2027" },
      { ad: "KalanGun", aciklama: "Bitişe kalan gün (bittiyse eksi)", ornek: "30" },
      {
        ad: "KalanGunMetni",
        aciklama: "\"30 gün kaldı\", \"yarın sona eriyor\", \"bugün sona eriyor\", \"2 gün önce sona erdi\"",
        ornek: "30 gün kaldı",
      },
      { ad: "SuresiDoldu", aciklama: "Bittiyse dolu: {{#SuresiDoldu}}...{{/SuresiDoldu}}", ornek: "" },
    ],
  },
};

export const epostaOlayMi = (v: unknown): v is EpostaOlayKodu =>
  typeof v === "string" && (EPOSTA_OLAY_KODLARI as readonly string[]).includes(v);

/** Olayın şablonda kullanılabilecek bütün değişkenleri (ortaklar dahil). */
export const olayDegiskenleri = (kod: EpostaOlayKodu) => [...EPOSTA_OLAYLARI[kod].degiskenler, ...ORTAK_DEGISKENLER];

/** Şablon ekranındaki önizleme ve test maili için örnek veri. */
export function ornekVeri(kod: EpostaOlayKodu): Record<string, string> {
  return Object.fromEntries(olayDegiskenleri(kod).map((d) => [d.ad, d.ornek]));
}

/**
 * Şablonda kullanılan ama olayda olmayan değişkenler (kayıtta uyarı için).
 * Mustache etiketleri: {{x}}, {{{x}}}, {{#x}}, {{^x}}, {{/x}}, {{&x}}.
 */
export function bilinmeyenDegiskenler(kod: EpostaOlayKodu, ...metinler: string[]) {
  const bilinen = new Set(olayDegiskenleri(kod).map((d) => d.ad));
  const bulunan = new Set<string>();
  for (const metin of metinler) {
    for (const m of metin.matchAll(/\{\{\{?\s*[#^/&]?\s*([\w.]+)\s*\}?\}\}/g)) {
      if (m[1] !== ".") bulunan.add(m[1]);
    }
  }
  return [...bulunan].filter((ad) => !bilinen.has(ad));
}
