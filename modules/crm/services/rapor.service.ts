import api from "@/lib/axios";
import type {
  CrmRaporDonem,
  CrmRaporPaketFiltre,
  CrmRaporPaketRow,
  CrmRaporSatis,
  CrmRaporTahsilat,
  CrmRaporTeklif,
} from "@/modules/crm/types/rapor";

const RAPOR_ENDPOINT = "/api/crm-rapor";

// IDKullanici ve IDSirket route'ta her zaman session'dan set ediliyor.
async function post<T>(type: string, params: object = {}): Promise<T> {
  const { data } = await api.post(RAPOR_ENDPOINT, { type, params });
  return data as T;
}

export const raporService = {
  /** Satış raporu: özet, aylık (tipe göre), satışçı, ilk 10 müşteri, iptal nedenleri, detay. */
  satis: (d: CrmRaporDonem) => post<CrmRaporSatis>("SELECT_SATIS", d),
  /** Teklif raporu: özet, aylık, hazırlayan, red nedenleri, detay. */
  teklif: (d: CrmRaporDonem) => post<CrmRaporTeklif>("SELECT_TEKLIF", d),
  /** Tahsilat (dönem) + alacak ve yaşlandırma (bugün). */
  tahsilat: (d: CrmRaporDonem) => post<CrmRaporTahsilat>("SELECT_TAHSILAT", d),
  /** Yenilenmemiş abonelikler, bitişe kalan güne göre (dönem almaz). */
  paketBitis: (f: CrmRaporPaketFiltre) =>
    post<CrmRaporPaketRow[]>("SELECT_PAKET_BITIS", f).then((d) => d ?? []),
};
