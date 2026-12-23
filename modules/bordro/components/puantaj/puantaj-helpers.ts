import { HAFTA_DATA } from "@/constants/data";

export type PuantajBadge = {
  label: string;
  className: string;
};

export type PuantajKodTuru =
  | "hafta-tatili"
  | "genel-tatil"
  | "izin"
  | "istirahat"
  | "devamsizlik"
  | "ucretsiz-izin"
  | "diger";

/**
 * Puantaj kod türlerinin renkleri. className gridde, bg/text (hex) Excel
 * aktarımında kullanılır; ikisi aynı tonlar olsun diye tek yerde.
 */
export const PUANTAJ_KOD_RENKLERI: Record<
  PuantajKodTuru,
  { className: string; bg: string; text: string }
> = {
  "hafta-tatili": {
    className: "bg-red-50 text-red-600 border border-red-100",
    bg: "#FEF2F2",
    text: "#DC2626",
  },
  "genel-tatil": {
    className: "bg-violet-50 text-violet-600 border border-violet-100",
    bg: "#F5F3FF",
    text: "#7C3AED",
  },
  izin: {
    className: "bg-blue-50 text-blue-600 border border-blue-100",
    bg: "#EFF6FF",
    text: "#2563EB",
  },
  istirahat: {
    className: "bg-orange-50 text-orange-600 border border-orange-100",
    bg: "#FFF7ED",
    text: "#EA580C",
  },
  devamsizlik: {
    className: "bg-rose-50 text-rose-600 border border-rose-100",
    bg: "#FFF1F2",
    text: "#E11D48",
  },
  "ucretsiz-izin": {
    className: "bg-amber-50 text-amber-600 border border-amber-100",
    bg: "#FFFBEB",
    text: "#D97706",
  },
  diger: {
    className: "bg-gray-50 text-gray-600 border border-gray-100",
    bg: "#F9FAFB",
    text: "#4B5563",
  },
};

const IZIN_KODLARI = ["YI", "CI", "EI", "DI", "MI", "SI", "GI", "SÜ"];
const UCRETSIZ_IZIN_KODLARI = ["19", "20", "21", "28", "29"];

/** Boş hücrede null; saat değerleri (7.5 vb.) ve tanınmayan kodlar "diger" */
export function getPuantajKodTuru(
  value: string | null | undefined,
): PuantajKodTuru | null {
  const code = value?.trim();
  if (!code) return null;
  if (code === "HT") return "hafta-tatili";
  if (code === "GT") return "genel-tatil";
  if (IZIN_KODLARI.includes(code)) return "izin";
  if (code === "01") return "istirahat";
  if (code === "15") return "devamsizlik";
  if (UCRETSIZ_IZIN_KODLARI.includes(code)) return "ucretsiz-izin";
  return "diger";
}

export function getPuantajBadge(
  value: string | null | undefined,
): PuantajBadge | null {
  const tur = getPuantajKodTuru(value);
  if (!tur) return null;
  return {
    label: value!.trim(),
    className: PUANTAJ_KOD_RENKLERI[tur].className,
  };
}

/** Şubede vardiya tanımı yoksa hafta tatili Pazar kabul edilir. */
export const VARSAYILAN_HAFTA_TATILI: readonly number[] = [7];

/**
 * Vardiya kaydındaki HaftaTatilGunu ("6", "6-7"; 1 Pazartesi ... 7 Pazar)
 * değerini gün numaralarına çevirir. Kayıt yoksa (undefined) varsayılan Pazar;
 * kayıt var ama alan boşsa hafta tatili yok demektir.
 */
export function parseHaftaTatilGunleri(
  deger: string | null | undefined,
): number[] {
  if (deger === undefined) return [...VARSAYILAN_HAFTA_TATILI];
  return String(deger ?? "")
    .split("-")
    .map((gun) => Number(gun.trim()))
    .filter((gun) => Number.isInteger(gun) && gun >= 1 && gun <= 7);
}

/**
 * @param tatilGunleri Hafta tatili günleri (1 Pazartesi ... 7 Pazar).
 *   Verilmezse HAFTA_DATA'daki sabit tanım (Pazar) kullanılır.
 */
export function getHaftaBilgisi(
  yil: number,
  ay: number,
  gunNo: number,
  tatilGunleri?: readonly number[],
) {
  const tarih = new Date(yil, ay - 1, gunNo);
  const jsGun = tarih.getDay(); // Pazar=0 ... Cumartesi=6
  const haftaNo = jsGun === 0 ? 7 : jsGun; // Pazartesi=1 ... Pazar=7
  const hafta = HAFTA_DATA.find((item) => Number(item.value) === haftaNo);
  return {
    isWeekend: tatilGunleri
      ? tatilGunleri.includes(haftaNo)
      : (hafta?.isWeekend ?? false),
    shortDay: hafta?.shortTr ?? "",
    haftaNo,
  };
}

export type PuantajKodAciklama = {
  kod: string;
  label: string;
  className: string; // getPuantajBadge ile aynı renkler
};

export const PUANTAJ_KOD_ACIKLAMALARI: PuantajKodAciklama[] = [
  {
    kod: "7.5",
    label: "Normal Mesai (çalışılan saat)",
    className: "bg-gray-50 text-gray-600 border border-gray-100",
  },
  {
    kod: "HT",
    label: "Hafta Tatili",
    className: "bg-red-50 text-red-600 border border-red-100",
  },
  {
    kod: "GT",
    label: "Genel Resmi Tatil",
    className: "bg-violet-50 text-violet-600 border border-violet-100",
  },
  {
    kod: "YI",
    label: "Yıllık İzin",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "MI",
    label: "Mazeret İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "SI",
    label: "Saatlik İzin",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "EI",
    label: "Evlilik İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "DI",
    label: "Doğum İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "CI",
    label: "Cenaze İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "GI",
    label: "Görev İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "SÜ",
    label: "Süt İzni",
    className: "bg-blue-50 text-blue-600 border border-blue-100",
  },
  {
    kod: "01",
    label: "İstirahat",
    className: "bg-orange-50 text-orange-600 border border-orange-100",
  },
  {
    kod: "15",
    label: "Devamsızlık",
    className: "bg-rose-50 text-rose-600 border border-rose-100",
  },
];
