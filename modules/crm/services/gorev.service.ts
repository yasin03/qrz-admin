import api from "@/lib/axios";
import { formatYerel } from "@/modules/core/lib/ajanda";
import type {
  CrmGorevAlanlari,
  CrmGorevDetay,
  CrmGorevDosyaIcerik,
  CrmGorevDosyaKaydetParams,
  CrmGorevDurumParams,
  CrmGorevGuncelleParams,
  CrmGorevInsertResponse,
  CrmGorevKaydetParams,
  CrmGorevListeFiltre,
  CrmGorevMaddelerParams,
  CrmGorevRow,
  CrmGorevYeniDosya,
  CrmGorevYorumGuncelleParams,
  CrmGorevYorumKaydetParams,
  CrmProjeAlanlari,
  CrmProjeDurum,
  CrmProjeGuncelleParams,
  CrmProjeInsertResponse,
  CrmProjeRow,
  DbId,
} from "@/modules/crm/types/gorev";

export const GOREV_ENDPOINT = "/api/gorev";

// IDKullanici ve IDSirket route'ta her zaman session'dan set ediliyor.
async function post<T>(type: string, params: object = {}): Promise<T> {
  const { data } = await api.post(GOREV_ENDPOINT, { type, params });
  return data as T;
}

const metin = (v: string | null | undefined) => v?.trim() || null;

const projePayload = (p: CrmProjeAlanlari) => ({
  Ad: p.Ad.trim(),
  Aciklama: metin(p.Aciklama),
  Renk: p.Renk || null,
});

/** Form alanları → route alanları. Hatırlatma sadece takvime eklenen görevde. */
function gorevPayload(p: CrmGorevAlanlari) {
  const ajanda = p.AjandayaEkle && p.SonTarih != null;
  return {
    IDCrmProje: p.IDCrmProje,
    Baslik: p.Baslik.trim(),
    Aciklama: metin(p.Aciklama),
    Oncelik: p.Oncelik,
    SonTarih: formatYerel(p.SonTarih),
    SaatVar: p.SonTarih != null && p.SaatVar,
    Sorumlular: p.Sorumlular,
    AjandayaEkle: ajanda,
    HatirlatmaDakika: ajanda ? p.HatirlatmaDakika : null,
    HatirlatmaKanal: ajanda && p.HatirlatmaDakika != null ? p.HatirlatmaKanal : null,
  };
}

/** Boyut sadece istemcide kullanılır; API'ye ad, tip ve içerik gider. */
const dosyaPayload = (d: CrmGorevYeniDosya[]) =>
  d.map(({ DosyaAdi, MimeTipi, Base64 }) => ({ DosyaAdi, MimeTipi, Base64 }));

export const gorevService = {
  /* ---------------- Proje ---------------- */

  /** Projeler + sayaçlar. Durum boş → aktif + arşiv. */
  projeList: (Durum: CrmProjeDurum | null = null) =>
    post<CrmProjeRow[]>("SELECT_PROJE_LIST", { Durum }).then((d) => d ?? []),

  projeInsert: (p: CrmProjeAlanlari) => post<CrmProjeInsertResponse>("INSERT_PROJE", projePayload(p)),

  projeUpdate: ({ IDCrmProje, ...p }: CrmProjeGuncelleParams) =>
    post<{ success: true }>("UPDATE_PROJE", { IDCrmProje, ...projePayload(p) }),

  /** 1 → arşivle, 0 → arşivden çıkar. */
  projeDurum: (IDCrmProje: DbId, Durum: CrmProjeDurum) =>
    post<{ success: true }>("UPDATE_PROJE_DURUM", { IDCrmProje, Durum }),

  /** Sadece görevi olmayan proje silinir. */
  projeDelete: (IDCrmProje: DbId) => post<{ success: true }>("DELETE_PROJE", { IDCrmProje }),

  /* ---------------- Görev ---------------- */

  /** Görevler. Boş filtre → şirketin tüm görevleri (tamamlanan / iptal dahil). */
  list: (f: CrmGorevListeFiltre = {}) =>
    post<CrmGorevRow[]>("SELECT_LIST", {
      IDCrmProje: f.IDCrmProje ?? null,
      Kapsam: f.Kapsam ?? null,
    }).then((d) => d ?? []),

  /** Görev + yorumlar + belge meta verileri. */
  detay: (IDCrmGorev: DbId) => post<CrmGorevDetay | null>("SELECT_BY_ID", { IDCrmGorev }),

  insert: ({ Maddeler, Dosyalar, ...p }: CrmGorevKaydetParams) =>
    post<CrmGorevInsertResponse>("INSERT", {
      ...gorevPayload(p),
      Maddeler,
      Dosyalar: dosyaPayload(Dosyalar),
    }),

  /** Formdaki tüm alanlar gönderilir. Durum ve maddeler ayrı. */
  update: ({ IDCrmGorev, ...p }: CrmGorevGuncelleParams) =>
    post<{ success: true }>("UPDATE", { IDCrmGorev, ...gorevPayload(p) }),

  durum: ({ IDCrmGorev, Durum }: CrmGorevDurumParams) =>
    post<{ success: true }>("UPDATE_DURUM", { IDCrmGorev, Durum }),

  /** Checklist'in tamamı yazılır. */
  maddeler: ({ IDCrmGorev, Maddeler }: CrmGorevMaddelerParams) =>
    post<{ success: true }>("UPDATE_MADDELER", { IDCrmGorev, Maddeler }),

  /** Sadece oluşturan. */
  delete: (IDCrmGorev: DbId) => post<{ success: true }>("DELETE", { IDCrmGorev }),

  /* ---------------- Yorum ---------------- */

  yorumInsert: ({ IDCrmGorev, Metin, Dosyalar }: CrmGorevYorumKaydetParams) =>
    post<{ IDCrmGorevYorum: DbId | null }>("INSERT_YORUM", {
      IDCrmGorev,
      Metin: metin(Metin),
      Dosyalar: dosyaPayload(Dosyalar),
    }),

  yorumUpdate: ({ IDCrmGorevYorum, Metin }: CrmGorevYorumGuncelleParams) =>
    post<{ success: true }>("UPDATE_YORUM", { IDCrmGorevYorum, Metin: metin(Metin) }),

  yorumDelete: (IDCrmGorevYorum: DbId) =>
    post<{ success: true }>("DELETE_YORUM", { IDCrmGorevYorum }),

  /* ---------------- Belge ---------------- */

  /** Görevin kendi ekleri. */
  dosyaInsert: ({ IDCrmGorev, Dosyalar }: CrmGorevDosyaKaydetParams) =>
    post<{ success: true }>("INSERT_DOSYA", { IDCrmGorev, Dosyalar: dosyaPayload(Dosyalar) }),

  /** İçerik (base64) — önizleme / indirme anında. */
  dosya: (IDCrmGorevDosya: DbId) =>
    post<CrmGorevDosyaIcerik | null>("SELECT_DOSYA", { IDCrmGorevDosya }),

  dosyaDelete: (IDCrmGorevDosya: DbId) =>
    post<{ success: true }>("DELETE_DOSYA", { IDCrmGorevDosya }),
};
