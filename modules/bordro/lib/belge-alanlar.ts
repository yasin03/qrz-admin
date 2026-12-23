// Özlük belgesi şablonlarının (templates/ozluk-belgeler/*.docx) alanları.
// Word'de {Alan} olarak yazılan yer tutucular buradaki anahtarlarla dolar.
// Kaynaklar: SubePersonel_SELECTByIDSubePersonel, Sube_SelectByIDSube,
// Sirket_SELECTByIDSirket, UcretCizelgesi_SELECTByIDSubePersonel.

import { formatMoney } from "@/lib/format";

type Deger = unknown;
type Kayit = Record<string, Deger> | null | undefined;

/* ------------------------------------------------------------------ */
/* Ortak biçimler                                                      */
/* ------------------------------------------------------------------ */

const bosMu = (deger: Deger) =>
  deger === null || deger === undefined || String(deger).trim() === "";

/** null / undefined → "", diğerleri trim'li metin. */
export const metin = (deger: Deger) => (bosMu(deger) ? "" : String(deger).trim());

/** Şirket listelerindeki "123-" önekini atar (ExportMenu ile aynı). */
export const sirketAdiTemizle = (deger: Deger) =>
  metin(deger).replace(/^\d+\s*-\s*/u, "");

/**
 * "1989-05-13T00:00:00.000Z" ya da Date → "13.05.1989".
 * mssql tarihleri Date olarak döner (UTC gece yarısı); saat dilimi günü
 * kaydırmasın diye tarih kısmı ISO metninden okunur. 1900 yılı backend'in
 * "boş tarih" karşılığı olduğu için boş sayılır.
 */
export const tarihMetni = (deger: Deger) => {
  const iso =
    deger instanceof Date
      ? Number.isNaN(deger.getTime())
        ? ""
        : deger.toISOString()
      : metin(deger);
  const eslesme = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!eslesme) return iso;
  if (Number(eslesme[1]) <= 1900) return "";
  return `${eslesme[3]}.${eslesme[2]}.${eslesme[1]}`;
};

/** 75000 → "75.000,00"; boş → "". */
export const paraMetni = (deger: Deger) =>
  bosMu(deger) ? "" : formatMoney(deger as number | string);

/**
 * Şirket alanları. Adres ve SGK işyeri sicili işyerine (şubeye) aittir;
 * şubede boşsa şirket kaydındaki değer kullanılır.
 */
export const sirketAlanlari = (sirket: Kayit, sube?: Kayit) => ({
  SirketAdi: sirketAdiTemizle(sirket?.SirketAdi),
  SirketAdresi: metin(sube?.SirketAdresi) || metin(sirket?.SirketAdresi),
  IsyeriSgkSicilNumarasi:
    metin(sube?.IsyeriSgkSicilNumarasi) || metin(sirket?.IsyeriSgkSicilNumarasi),
});

/* ------------------------------------------------------------------ */
/* Personel belgeleri (sözleşmeler, İbraname, formlar, tutanaklar)     */
/* ------------------------------------------------------------------ */

// SubePersonel.UcretTipi kodları
const UCRET_TIPLERI: Record<string, string> = { "9": "BRÜT", "10": "NET" };

// Cümle içindeki tarih ({BaslangicTarihi}) yoksa noktalı boşluk kalır, elle
// doldurulur. Tablo hücrelerindeki tarihler ({IseSonGirisTarihi},
// {CikisTarihi}) yoksa boş kalır.
const BOS_TARIH = "......./......./20...";

export const ucretTipiMetni = (kod: Deger) => UCRET_TIPLERI[metin(kod)] ?? "";

export const personelAlanlari = (
  personel: Kayit,
  kurum: { sirket: Kayit; sube?: Kayit },
) => ({
  ...sirketAlanlari(kurum.sirket, kurum.sube),
  Ad: metin(personel?.Ad),
  Soyad: metin(personel?.Soyad),
  TcKimlikNo: metin(personel?.TcKimlikNo),
  // SubePersonel.SicilNo SSK sicil numarası değildir; şablonlarda
  // "SSK Sicil No" elle doldurulur.
  DogumYeri: metin(personel?.DogumYeri),
  DogumTarihi: tarihMetni(personel?.DogumTarihi),
  Adres: metin(personel?.Adres),
  Telefon: metin(personel?.Telefon),
  Ucret: paraMetni(personel?.Ucret),
  UcretTipi: ucretTipiMetni(personel?.UcretTipi),
  BaslangicTarihi: tarihMetni(personel?.IseSonGirisTarihi) || BOS_TARIH,
  IseSonGirisTarihi: tarihMetni(personel?.IseSonGirisTarihi),
  CikisTarihi: tarihMetni(personel?.CikisTarihi),
});

/* ------------------------------------------------------------------ */
/* Aylık Puantaj Cetveli                                               */
/* ------------------------------------------------------------------ */

const AY_ADLARI = [
  "OCAK",
  "ŞUBAT",
  "MART",
  "NİSAN",
  "MAYIS",
  "HAZİRAN",
  "TEMMUZ",
  "AĞUSTOS",
  "EYLÜL",
  "EKİM",
  "KASIM",
  "ARALIK",
];

/** "7.5" → "7,5", " Yİ" → "Yİ", "-" / boş → "". */
export const gunDegeri = (deger: Deger) => {
  const m = metin(deger);
  if (m === "" || m === "-") return "";
  return /^-?\d+(\.\d+)?$/.test(m) ? m.replace(".", ",") : m;
};

export const ayAdi = (ay: Deger) =>
  AY_ADLARI[Number(ay) - 1] ?? metin(ay);

/** Toplamlar yordamdan geldiği gibi yazılır, burada hesaplanmaz. */
export const puantajAlanlari = (
  kayit: Kayit,
  kurum: { sirket: Kayit; sube?: Kayit },
  donem: { yil: Deger; ay: Deger },
) => {
  const gunler: Record<string, string> = {};
  for (let gun = 1; gun <= 31; gun++) {
    gunler[`G${gun}`] = gunDegeri(kayit?.[`G${gun}`]);
  }

  return {
    SirketAdi: sirketAlanlari(kurum.sirket, kurum.sube).SirketAdi,
    Yil: metin(kayit?.Yil) || metin(donem.yil),
    Ay: ayAdi(kayit?.Ay ?? donem.ay),
    AdSoyad: metin(kayit?.AdSoyad).replace(/\s+/g, " "),
    ...gunler,
    ToplamSaat: gunDegeri(kayit?.ToplamSaat),
    ToplamGun: gunDegeri(kayit?.ToplamGun),
  };
};
