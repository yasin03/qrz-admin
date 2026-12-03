import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { raporService } from "@/modules/crm/services/rapor.service";
import type { CrmRaporDonem, CrmRaporPaketFiltre } from "@/modules/crm/types/rapor";

export const CRM_RAPOR_SATIS_QUERY_KEY = "crm-rapor-satis";
export const CRM_RAPOR_TEKLIF_QUERY_KEY = "crm-rapor-teklif";
export const CRM_RAPOR_PAKET_QUERY_KEY = "crm-rapor-paket";
export const CRM_RAPOR_TAHSILAT_QUERY_KEY = "crm-rapor-tahsilat";

// Özel aralıkta tarih yarım girilmişken sorgu atılmaz.
const donemTamam = (d: CrmRaporDonem) => Boolean(d.Baslangic && d.Bitis && d.Bitis >= d.Baslangic);

/** Satış raporu. Dönem değişince önceki sonuç ekranda kalır (grafikler boşalıp dolmasın). */
export function useCrmRaporSatis(donem: CrmRaporDonem, enabled = true) {
  return useQuery({
    queryKey: [CRM_RAPOR_SATIS_QUERY_KEY, donem.Baslangic, donem.Bitis],
    queryFn: () => raporService.satis(donem),
    enabled: enabled && donemTamam(donem),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Satış raporu alınamadı." },
  });
}

/** Teklif raporu. */
export function useCrmRaporTeklif(donem: CrmRaporDonem, enabled = true) {
  return useQuery({
    queryKey: [CRM_RAPOR_TEKLIF_QUERY_KEY, donem.Baslangic, donem.Bitis],
    queryFn: () => raporService.teklif(donem),
    enabled: enabled && donemTamam(donem),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Teklif raporu alınamadı." },
  });
}

/** Tahsilat ve alacak raporu. */
export function useCrmRaporTahsilat(donem: CrmRaporDonem, enabled = true) {
  return useQuery({
    queryKey: [CRM_RAPOR_TAHSILAT_QUERY_KEY, donem.Baslangic, donem.Bitis],
    queryFn: () => raporService.tahsilat(donem),
    enabled: enabled && donemTamam(donem),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Tahsilat raporu alınamadı." },
  });
}

/** Paket bitiş raporu (bugünün durumu). TumSirketler: admin için tüm şirketler. */
export function useCrmRaporPaketBitis(filtre: CrmRaporPaketFiltre, enabled = true) {
  return useQuery({
    queryKey: [CRM_RAPOR_PAKET_QUERY_KEY, filtre.GecmisGun, Boolean(filtre.TumSirketler)],
    queryFn: () => raporService.paketBitis(filtre),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Paket bitiş raporu alınamadı." },
  });
}
