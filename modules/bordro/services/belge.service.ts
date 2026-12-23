// Özlük belgesi indirme. API: app/api/(bordro)/belge/route.js
import api, { ApiClientError } from "@/lib/axios";

const BELGE_ENDPOINT = "/api/belge";

type DonemParams = {
  /** Sadece dönemli belgelerde (Aylık Puantaj Cetveli) */
  Yil?: string;
  Ay?: string;
};

export type BelgeIndirParams = DonemParams & {
  BelgeKodu: string;
  IDSubePersonel: string | number;
};

/** Çoklu personel → her personele bir .docx, tek .zip */
export type BelgeTopluIndirParams = DonemParams & {
  BelgeKodu: string;
  IDSubePersonelListesi: (string | number)[];
};

export type BelgeDosyasi = { blob: Blob; dosyaAdi: string };

/** Content-Disposition'daki filename*=UTF-8''... değerini okur */
function dosyaAdiOku(baslik: string | undefined, varsayilan: string) {
  const eslesme = /filename\*=UTF-8''([^;]+)/i.exec(baslik ?? "");
  return eslesme ? decodeURIComponent(eslesme[1]) : varsayilan;
}

/**
 * Dosya dönen istek. Cevap blob olduğu için hata mesajı axios
 * interceptor'ında okunamıyor; durum burada kontrol edilip JSON hata
 * gövdesindeki mesaj ApiClientError olarak fırlatılır.
 */
async function dosyaIste(
  type: string,
  params: object,
  varsayilanAd: string,
): Promise<BelgeDosyasi> {
  const response = await api.post<Blob>(
    BELGE_ENDPOINT,
    { type, params },
    { responseType: "blob", validateStatus: () => true },
  );

  if (response.status !== 200) {
    let mesaj = "Belge oluşturulamadı.";
    try {
      const govde = JSON.parse(await response.data.text());
      mesaj = govde?.message || govde?.error?.message || mesaj;
    } catch {
      // JSON değilse varsayılan mesaj
    }
    throw new ApiClientError(mesaj, response.status);
  }

  return {
    blob: response.data,
    dosyaAdi: dosyaAdiOku(response.headers["content-disposition"], varsayilanAd),
  };
}

/** Tek personelin doldurulmuş .docx dosyası */
const belgeIndir = (params: BelgeIndirParams) =>
  dosyaIste("SELECT_BELGE_DOCX", params, `${params.BelgeKodu}.docx`);

/** Seçili personellerin belgeleri tek .zip içinde */
const belgeTopluIndir = (params: BelgeTopluIndirParams) =>
  dosyaIste("SELECT_BELGE_ZIP", params, `${params.BelgeKodu}.zip`);

export const belgeService = { belgeIndir, belgeTopluIndir };
