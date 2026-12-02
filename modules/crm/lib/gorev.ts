import type { ComponentProps } from "react";
import { differenceInCalendarDays, format } from "date-fns";

import type { Badge } from "@/components/ui/badge";
import { parseYerel } from "@/modules/core/lib/ajanda";
import { SECILMEDI, type GorevForm, type ProjeForm } from "@/modules/crm/schemas/gorev.schema";
import type {
  CrmGorevAlanlari,
  CrmGorevDurum,
  CrmGorevOncelik,
  CrmGorevRow,
  CrmProjeAlanlari,
  CrmProjeRow,
  DbId,
} from "@/modules/crm/types/gorev";

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>["variant"]>;

/* ------------------------------------------------------------------ */
/* Etiketler                                                           */
/* ------------------------------------------------------------------ */

/** Pano sütun sırası da budur. */
export const GOREV_DURUMLARI: CrmGorevDurum[] = [0, 1, 2, 3, 4];

export const GOREV_DURUM: Record<CrmGorevDurum, { label: string; variant: BadgeVariant }> = {
  0: { label: "Yapılacak", variant: "gray" },
  1: { label: "Devam ediyor", variant: "info" },
  2: { label: "Test", variant: "purple" },
  3: { label: "Tamamlandı", variant: "success" },
  4: { label: "İptal", variant: "danger" },
};

export const GOREV_DURUM_SECENEKLERI = GOREV_DURUMLARI.map((d) => ({
  value: String(d),
  label: GOREV_DURUM[d].label,
}));

export const GOREV_ONCELIK: Record<CrmGorevOncelik, { label: string; variant: BadgeVariant }> = {
  1: { label: "Düşük", variant: "gray" },
  2: { label: "Orta", variant: "warning" },
  3: { label: "Yüksek", variant: "danger" },
};

export const GOREV_ONCELIK_SECENEKLERI = ([3, 2, 1] as CrmGorevOncelik[]).map((o) => ({
  value: String(o),
  label: GOREV_ONCELIK[o].label,
}));

/** Açık görev: Yapılacak, Devam ediyor, Test. */
export const gorevAcikMi = (d: CrmGorevDurum) => d === 0 || d === 1 || d === 2;

/** Proje rengi verilmemişse kullanılan nötr renk. */
export const VARSAYILAN_PROJE_RENGI = "#64748B";

/** "Ali Yılmaz" → "AY", "ali" → "AL". */
export function basHarfler(ad: string | null | undefined) {
  const parcalar = (ad ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parcalar.length) return "?";
  if (parcalar.length === 1) return parcalar[0].slice(0, 2).toLocaleUpperCase("tr");
  return (parcalar[0][0] + parcalar[parcalar.length - 1][0]).toLocaleUpperCase("tr");
}

/* ------------------------------------------------------------------ */
/* Tarih                                                               */
/* ------------------------------------------------------------------ */

/** Son tarih gösterimi: "05.12.2026" ya da saatliyse "05.12.2026 14:30". */
export function gorevSonTarihFormat(g: Pick<CrmGorevRow, "SonTarih" | "SaatVar">) {
  const d = parseYerel(g.SonTarih);
  if (!d) return "-";
  return format(d, g.SaatVar ? "dd.MM.yyyy HH:mm" : "dd.MM.yyyy");
}

/**
 * Göreli son tarih metni (açık görevlerde): "Bugün", "Yarın", "3 gün kaldı",
 * "2 gün gecikti". Kapalı ya da tarihsiz görevde null.
 */
export function gorevSonTarihMetni(g: Pick<CrmGorevRow, "SonTarih" | "Durum">, bugun = new Date()) {
  const d = parseYerel(g.SonTarih);
  if (!d || !gorevAcikMi(g.Durum)) return null;
  const fark = differenceInCalendarDays(d, bugun);
  if (fark === 0) return "Bugün";
  if (fark === 1) return "Yarın";
  if (fark < 0) return `${-fark} gün gecikti`;
  return `${fark} gün kaldı`;
}

/* ------------------------------------------------------------------ */
/* Yetki (SP ile aynı kural; asıl kontrol SP'de)                       */
/* ------------------------------------------------------------------ */

/**
 * - duzenle: görev, durum, checklist, göreve belge → oluşturan + sorumlular
 * - sil: sadece oluşturan
 */
export function gorevIzin(g: Pick<CrmGorevRow, "IDKullanici" | "Sorumlular">, benimID: DbId | null | undefined) {
  if (benimID == null) return { duzenle: false, sil: false };
  const ben = String(benimID);
  const olusturan = String(g.IDKullanici) === ben;
  const sorumlu = g.Sorumlular.some((id) => String(id) === ben);
  return { duzenle: olusturan || sorumlu, sil: olusturan };
}

/* ------------------------------------------------------------------ */
/* Form dönüştürücüler                                                 */
/* ------------------------------------------------------------------ */

export function projeFormVarsayilan(p?: CrmProjeRow | null): ProjeForm {
  return {
    Ad: p?.ProjeAdi ?? "",
    Aciklama: p?.Aciklama ?? "",
    Renk: p?.Renk ?? "",
  };
}

export const projeFormdanParams = (f: ProjeForm): CrmProjeAlanlari => ({
  Ad: f.Ad,
  Aciklama: f.Aciklama || null,
  Renk: f.Renk || null,
});

/**
 * Kayıt → form; kayıt yoksa yeni görev formu (seçili proje, sorumlu: ben,
 * öncelik orta, takvime eklenirse 15 dk önce hatırlatma).
 */
export function gorevFormVarsayilan(
  g?: CrmGorevRow | null,
  yeni: { IDCrmProje?: DbId | null; benimID?: DbId | null } = {},
): GorevForm {
  if (!g) {
    return {
      IDCrmProje: yeni.IDCrmProje != null ? String(yeni.IDCrmProje) : "",
      Baslik: "",
      Aciklama: "",
      Oncelik: "2",
      SonTarih: "",
      Saat: "",
      Sorumlular: yeni.benimID != null ? [String(yeni.benimID)] : [],
      AjandayaEkle: false,
      HatirlatmaDakika: "15",
      HatirlatmaEposta: false,
      Maddeler: [],
      Dosyalar: [],
    };
  }

  const son = parseYerel(g.SonTarih);
  return {
    IDCrmProje: String(g.IDCrmProje),
    Baslik: g.Baslik,
    Aciklama: g.Aciklama ?? "",
    Oncelik: String(g.Oncelik) as GorevForm["Oncelik"],
    SonTarih: son ? format(son, "yyyy-MM-dd") : "",
    Saat: son && g.SaatVar ? format(son, "HH:mm") : "",
    Sorumlular: g.Sorumlular.map(String),
    AjandayaEkle: g.AjandadaVar,
    HatirlatmaDakika: g.AjandadaVar
      ? g.HatirlatmaDakika != null
        ? String(g.HatirlatmaDakika)
        : SECILMEDI
      : "15",
    HatirlatmaEposta: g.HatirlatmaKanal === 2 || g.HatirlatmaKanal === 3,
    Maddeler: [],
    Dosyalar: [],
  };
}

/** Form → servis parametreleri (insert ve update ortak alanlar). */
export function gorevFormdanParams(f: GorevForm): CrmGorevAlanlari {
  const sonTarih = f.SonTarih ? parseYerel(`${f.SonTarih}T${f.Saat || "00:00"}:00`) : null;
  const dakika = f.AjandayaEkle && f.HatirlatmaDakika !== SECILMEDI ? Number(f.HatirlatmaDakika) : null;
  return {
    IDCrmProje: f.IDCrmProje,
    Baslik: f.Baslik,
    Aciklama: f.Aciklama || null,
    Oncelik: Number(f.Oncelik) as CrmGorevOncelik,
    SonTarih: sonTarih,
    SaatVar: !!f.Saat,
    Sorumlular: f.Sorumlular.map(Number),
    AjandayaEkle: f.AjandayaEkle && sonTarih != null,
    HatirlatmaDakika: dakika,
    HatirlatmaKanal: dakika == null ? null : f.HatirlatmaEposta ? 3 : 1,
  };
}
