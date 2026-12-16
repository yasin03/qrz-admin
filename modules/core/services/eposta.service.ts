import api from "@/lib/axios";
import type {
  DbId,
  EpostaGonderimHazirlik,
  EpostaGonderimOnizleme,
  EpostaGonderimOnizlemeParams,
  EpostaGonderParams,
  EpostaGonderResponse,
  EpostaKaynak,
  EpostaLogFiltre,
  EpostaLogRow,
  EpostaOlayKodu,
  EpostaOtomasyonGuncelleParams,
  EpostaOtomasyonKaydetParams,
  EpostaOtomasyonRow,
  EpostaSablonGuncelleParams,
  EpostaSablonInsertResponse,
  EpostaSablonKaydetParams,
  EpostaSablonOnizleme,
  EpostaSablonOnizlemeParams,
  EpostaSablonRow,
  YenilemeTaramaSonucu,
} from "@/modules/core/types/eposta";

const EPOSTA_ENDPOINT = "/api/eposta";

// IDKullanici ve IDSirket route'ta her zaman session'dan set ediliyor.
async function post<T>(type: string, params: object = {}): Promise<T> {
  const { data } = await api.post(EPOSTA_ENDPOINT, { type, params });
  return data as T;
}

const metin = (v: string | null | undefined) => v?.trim() || null;

export const epostaService = {
  /* ---------------- Şablon yönetimi (ADMIN) ---------------- */

  /** Sistem şablonları; OlayKodu boş → hepsi. */
  sablonList: (OlayKodu?: EpostaOlayKodu | null) =>
    post<EpostaSablonRow[]>("SELECT_SABLON_LIST", { OlayKodu: OlayKodu ?? null }).then((d) => d ?? []),

  sablonInsert: (p: EpostaSablonKaydetParams) =>
    post<EpostaSablonInsertResponse>("INSERT_SABLON", { ...p, Ad: p.Ad.trim() }),

  sablonUpdate: (p: EpostaSablonGuncelleParams) => post<{ success: true }>("UPDATE_SABLON", { ...p, Ad: p.Ad.trim() }),

  sablonVarsayilan: (IDEpostaSablon: DbId) =>
    post<{ success: true }>("UPDATE_SABLON_VARSAYILAN", { IDEpostaSablon }),

  sablonDelete: (IDEpostaSablon: DbId) => post<{ success: true }>("DELETE_SABLON", { IDEpostaSablon }),

  sablonOnizleme: (p: EpostaSablonOnizlemeParams) => post<EpostaSablonOnizleme>("SELECT_SABLON_ONIZLEME", p),

  /** Örnek veriyle kullanıcının kendi adresine test maili. */
  sablonTest: (p: EpostaSablonOnizlemeParams) => post<{ Alici: string }>("INSERT_SABLON_TEST", p),

  /* ---------------- Otomasyon (ADMIN) ---------------- */

  otomasyonList: (OlayKodu?: EpostaOlayKodu | null) =>
    post<EpostaOtomasyonRow[]>("SELECT_OTOMASYON_LIST", { OlayKodu: OlayKodu ?? null }).then((d) => d ?? []),

  otomasyonInsert: (p: EpostaOtomasyonKaydetParams) =>
    post<{ IDEpostaOtomasyon: DbId | null }>("INSERT_OTOMASYON", { ...p, Ad: p.Ad.trim() }),

  otomasyonUpdate: (p: EpostaOtomasyonGuncelleParams) =>
    post<{ success: true }>("UPDATE_OTOMASYON", { ...p, Ad: p.Ad.trim() }),

  otomasyonDelete: (IDEpostaOtomasyon: DbId) => post<{ success: true }>("DELETE_OTOMASYON", { IDEpostaOtomasyon }),

  /** Bugünkü yenileme hatırlatmaları (oturumdaki şirket). Deneme → gönderilmez, sadece liste. */
  otomasyonCalistir: (Deneme: boolean) => post<YenilemeTaramaSonucu>("INSERT_OTOMASYON_CALISTIR", { Deneme }),

  /* ---------------- Gönderim ---------------- */

  gonderimHazirlik: (k: EpostaKaynak) => post<EpostaGonderimHazirlik>("SELECT_GONDERIM_HAZIRLIK", k),

  gonderimOnizleme: (p: EpostaGonderimOnizlemeParams) =>
    post<EpostaGonderimOnizleme>("SELECT_GONDERIM_ONIZLEME", { ...p, Mesaj: metin(p.Mesaj) }),

  gonder: (p: EpostaGonderParams) =>
    post<EpostaGonderResponse>("INSERT_GONDERIM", {
      ...p,
      Alici: p.Alici.trim(),
      Cc: metin(p.Cc),
      Konu: metin(p.Konu),
      Mesaj: metin(p.Mesaj),
    }),

  /* ---------------- Geçmiş ---------------- */

  logList: (f: EpostaLogFiltre) => post<EpostaLogRow[]>("SELECT_LOG", f).then((d) => d ?? []),
};
