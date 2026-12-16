import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { epostaService } from "@/modules/core/services/eposta.service";
import type {
  DbId,
  EpostaGonderimOnizlemeParams,
  EpostaGonderParams,
  EpostaKaynak,
  EpostaLogFiltre,
  EpostaOtomasyonGuncelleParams,
  EpostaOtomasyonKaydetParams,
  EpostaSablonGuncelleParams,
  EpostaSablonKaydetParams,
  EpostaSablonOnizlemeParams,
} from "@/modules/core/types/eposta";

export const EPOSTA_SABLON_LIST_QUERY_KEY = "eposta-sablon-list";
export const EPOSTA_LOG_LIST_QUERY_KEY = "eposta-log-list";
export const EPOSTA_GONDERIM_HAZIRLIK_QUERY_KEY = "eposta-gonderim-hazirlik";
export const EPOSTA_GONDERIM_ONIZLEME_QUERY_KEY = "eposta-gonderim-onizleme";
export const EPOSTA_SABLON_ONIZLEME_QUERY_KEY = "eposta-sablon-onizleme";
export const EPOSTA_OTOMASYON_LIST_QUERY_KEY = "eposta-otomasyon-list";
export const EPOSTA_OTOMASYON_DENEME_QUERY_KEY = "eposta-otomasyon-deneme";

/* ------------------------------------------------------------------ */
/* Şablonlar (ADMIN)                                                   */
/* ------------------------------------------------------------------ */

/** Tüm sistem şablonları (gövde dahil). */
export function useEpostaSablonlari(enabled = true) {
  return useQuery({
    queryKey: [EPOSTA_SABLON_LIST_QUERY_KEY],
    queryFn: () => epostaService.sablonList(),
    enabled,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "E-posta şablonları alınamadı." },
  });
}

/**
 * Kaydedilmemiş şablonun örnek veriyle önizlemesi. Metin değiştikçe çağıran
 * taraf parametreyi geciktirerek (debounce) verir; null → sorgu çalışmaz.
 */
export function useEpostaSablonOnizleme(p: EpostaSablonOnizlemeParams | null) {
  return useQuery({
    queryKey: [EPOSTA_SABLON_ONIZLEME_QUERY_KEY, p],
    queryFn: () => epostaService.sablonOnizleme(p!),
    enabled: !!p,
    placeholderData: (onceki) => onceki,
    meta: { hataMesaji: "Önizleme oluşturulamadı." },
  });
}

/** Şablon değişince şablon listesi ve açık gönderim pencereleri tazelenir. */
function useEpostaSablonYenile() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of [EPOSTA_SABLON_LIST_QUERY_KEY, EPOSTA_GONDERIM_HAZIRLIK_QUERY_KEY]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useInsertEpostaSablon() {
  const yenile = useEpostaSablonYenile();
  return useMutation({
    mutationFn: (p: EpostaSablonKaydetParams) => epostaService.sablonInsert(p),
    onSuccess: yenile,
  });
}

export function useUpdateEpostaSablon() {
  const yenile = useEpostaSablonYenile();
  return useMutation({
    mutationFn: (p: EpostaSablonGuncelleParams) => epostaService.sablonUpdate(p),
    onSuccess: yenile,
  });
}

export function useVarsayilanEpostaSablon() {
  const yenile = useEpostaSablonYenile();
  return useMutation({
    mutationFn: (IDEpostaSablon: DbId) => epostaService.sablonVarsayilan(IDEpostaSablon),
    onSuccess: yenile,
  });
}

export function useDeleteEpostaSablon() {
  const yenile = useEpostaSablonYenile();
  return useMutation({
    mutationFn: (IDEpostaSablon: DbId) => epostaService.sablonDelete(IDEpostaSablon),
    onSuccess: yenile,
  });
}

/** Döner: { Alici } — test mailinin gittiği adres. */
export function useTestEpostaSablon() {
  return useMutation({
    mutationFn: (p: EpostaSablonOnizlemeParams) => epostaService.sablonTest(p),
  });
}

/* ------------------------------------------------------------------ */
/* Otomasyon (ADMIN)                                                   */
/* ------------------------------------------------------------------ */

export function useEpostaOtomasyonlari(enabled = true) {
  return useQuery({
    queryKey: [EPOSTA_OTOMASYON_LIST_QUERY_KEY],
    queryFn: () => epostaService.otomasyonList(),
    enabled,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Otomasyon kuralları alınamadı." },
  });
}

/** Bugün kimlere hatırlatma gideceği (gönderilmez). Kural değişince tazelenir. */
export function useEpostaOtomasyonDeneme(enabled = true) {
  return useQuery({
    queryKey: [EPOSTA_OTOMASYON_DENEME_QUERY_KEY],
    queryFn: () => epostaService.otomasyonCalistir(true),
    enabled,
    staleTime: 0,
    meta: { hataMesaji: "Bugünkü hatırlatmalar alınamadı." },
  });
}

function useEpostaOtomasyonYenile() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of [EPOSTA_OTOMASYON_LIST_QUERY_KEY, EPOSTA_OTOMASYON_DENEME_QUERY_KEY, EPOSTA_LOG_LIST_QUERY_KEY]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

export function useInsertEpostaOtomasyon() {
  const yenile = useEpostaOtomasyonYenile();
  return useMutation({
    mutationFn: (p: EpostaOtomasyonKaydetParams) => epostaService.otomasyonInsert(p),
    onSuccess: yenile,
  });
}

export function useUpdateEpostaOtomasyon() {
  const yenile = useEpostaOtomasyonYenile();
  return useMutation({
    mutationFn: (p: EpostaOtomasyonGuncelleParams) => epostaService.otomasyonUpdate(p),
    onSuccess: yenile,
  });
}

export function useDeleteEpostaOtomasyon() {
  const yenile = useEpostaOtomasyonYenile();
  return useMutation({
    mutationFn: (IDEpostaOtomasyon: DbId) => epostaService.otomasyonDelete(IDEpostaOtomasyon),
    onSuccess: yenile,
  });
}

/** Bugünkü hatırlatmaları şimdi gönderir (zamanlayıcıyı beklemeden). Aktiviteler de tazelenir. */
export function useCalistirEpostaOtomasyon(yenilenecekKeyler: string[] = []) {
  const yenile = useEpostaOtomasyonYenile();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => epostaService.otomasyonCalistir(false),
    onSettled: () => {
      yenile();
      for (const key of yenilenecekKeyler) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Gönderim penceresi                                                  */
/* ------------------------------------------------------------------ */

/** Pencere açılırken: varsayılan alıcı, ek adları, şablon seçenekleri. */
export function useEpostaGonderimHazirlik(k: EpostaKaynak | null) {
  return useQuery({
    queryKey: [EPOSTA_GONDERIM_HAZIRLIK_QUERY_KEY, k],
    queryFn: () => epostaService.gonderimHazirlik(k!),
    enabled: !!k,
    staleTime: 0,
    meta: { hataMesaji: "E-posta bilgileri alınamadı." },
  });
}

/** Gerçek veriyle doldurulmuş mail (PDF üretilmez). Mesaj için çağıran debounce eder. */
export function useEpostaGonderimOnizleme(p: EpostaGonderimOnizlemeParams | null) {
  return useQuery({
    queryKey: [EPOSTA_GONDERIM_ONIZLEME_QUERY_KEY, p],
    queryFn: () => epostaService.gonderimOnizleme(p!),
    enabled: !!p,
    placeholderData: (onceki) => onceki,
    meta: { hataMesaji: "E-posta önizlemesi oluşturulamadı." },
  });
}

/**
 * Gönderim. Başarılıysa gönderim geçmişi ve çağıranın verdiği listeler
 * tazelenir (ör. teklif durumu Gönderildi olur, kişiye aktivite düşer).
 */
export function useEpostaGonder(yenilenecekKeyler: string[] = []) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (p: EpostaGonderParams) => epostaService.gonder(p),
    // Hata olsa da log satırı yazılmış olabilir (Durum 3); geçmiş her durumda tazelenir.
    onSettled: () => queryClient.invalidateQueries({ queryKey: [EPOSTA_LOG_LIST_QUERY_KEY] }),
    onSuccess: () => {
      for (const key of yenilenecekKeyler) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });
}

/* ------------------------------------------------------------------ */
/* Geçmiş                                                              */
/* ------------------------------------------------------------------ */

/** Bir kaydın gönderim geçmişi (en yeni üstte). */
export function useEpostaLoglari(f: EpostaLogFiltre | null, enabled = true) {
  return useQuery({
    queryKey: [EPOSTA_LOG_LIST_QUERY_KEY, f?.Kaynak, f ? String(f.KaynakID) : null],
    queryFn: () => epostaService.logList(f!),
    enabled: enabled && !!f,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Gönderim geçmişi alınamadı." },
  });
}
