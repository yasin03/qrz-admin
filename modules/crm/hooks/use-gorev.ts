import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { AJANDA_LIST_QUERY_KEY } from "@/modules/core/hooks/use-ajanda";
import { gorevService } from "@/modules/crm/services/gorev.service";
import type {
  CrmGorevDosyaKaydetParams,
  CrmGorevDurumParams,
  CrmGorevGuncelleParams,
  CrmGorevKaydetParams,
  CrmGorevListeFiltre,
  CrmGorevMaddelerParams,
  CrmGorevRow,
  CrmGorevYorumGuncelleParams,
  CrmGorevYorumKaydetParams,
  CrmProjeAlanlari,
  CrmProjeDurum,
  CrmProjeGuncelleParams,
  DbId,
} from "@/modules/crm/types/gorev";

export const CRM_PROJE_LIST_QUERY_KEY = "crm-proje-list";
export const CRM_GOREV_LIST_QUERY_KEY = "crm-gorev-list";
export const CRM_GOREV_DETAY_QUERY_KEY = "crm-gorev-detay";
export const CRM_GOREV_DOSYA_QUERY_KEY = "crm-gorev-dosya";

/* ------------------------------------------------------------------ */
/* Sorgular                                                            */
/* ------------------------------------------------------------------ */

/** Projeler + sayaçlar (aktif + arşiv). */
export function useCrmProjeler(enabled = true) {
  return useQuery({
    queryKey: [CRM_PROJE_LIST_QUERY_KEY],
    queryFn: () => gorevService.projeList(),
    enabled,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Proje listesi alınamadı." },
  });
}

/** Görevler. IDCrmProje boş → tüm projeler; Kapsam boş → tümü. */
export function useCrmGorevler(filtre: CrmGorevListeFiltre = {}, enabled = true) {
  const IDCrmProje = filtre.IDCrmProje ?? null;
  const Kapsam = filtre.Kapsam ?? null;

  return useQuery({
    queryKey: [CRM_GOREV_LIST_QUERY_KEY, String(IDCrmProje ?? ""), Kapsam],
    queryFn: () => gorevService.list({ IDCrmProje, Kapsam }),
    enabled,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Görev listesi alınamadı." },
  });
}

/** Görev + yorumlar + belge meta verileri. */
export function useCrmGorevDetay(IDCrmGorev: DbId | null | undefined) {
  return useQuery({
    queryKey: [CRM_GOREV_DETAY_QUERY_KEY, String(IDCrmGorev)],
    queryFn: () => gorevService.detay(IDCrmGorev!),
    enabled: IDCrmGorev != null && IDCrmGorev !== "",
    meta: { hataMesaji: "Görev bilgileri alınamadı." },
  });
}

/**
 * Belgenin içeriği (base64). Sadece önizleme / indirme anında çekilir;
 * içerik değişmediği için uzun süre önbellekte kalır.
 */
export function useCrmGorevDosya(IDCrmGorevDosya: DbId | null | undefined, enabled = true) {
  return useQuery({
    queryKey: [CRM_GOREV_DOSYA_QUERY_KEY, String(IDCrmGorevDosya)],
    queryFn: () => gorevService.dosya(IDCrmGorevDosya!),
    enabled: enabled && IDCrmGorevDosya != null && IDCrmGorevDosya !== "",
    staleTime: 30 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    meta: { hataMesaji: "Belge alınamadı." },
  });
}

/* ------------------------------------------------------------------ */
/* Mutasyonlar                                                         */
/* ------------------------------------------------------------------ */

/**
 * Görev değişince proje sayaçları, görev listeleri ve detay tazelenir.
 * Ajanda: "Ajandaya ekle", iptal ve silme takvim kaydını değiştirir.
 */
function useGorevYenile() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of [
      CRM_PROJE_LIST_QUERY_KEY,
      CRM_GOREV_LIST_QUERY_KEY,
      CRM_GOREV_DETAY_QUERY_KEY,
      AJANDA_LIST_QUERY_KEY,
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

/** Sadece proje listesi (görevlerin proje adı / rengi de değişebilir). */
function useProjeYenile() {
  const queryClient = useQueryClient();
  return () => {
    for (const key of [CRM_PROJE_LIST_QUERY_KEY, CRM_GOREV_LIST_QUERY_KEY, CRM_GOREV_DETAY_QUERY_KEY]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
}

/* ---------------- Proje ---------------- */

/** Döner: { IDCrmProje }. */
export function useInsertCrmProje() {
  const yenile = useProjeYenile();
  return useMutation({
    mutationFn: (params: CrmProjeAlanlari) => gorevService.projeInsert(params),
    onSuccess: yenile,
  });
}

export function useUpdateCrmProje() {
  const yenile = useProjeYenile();
  return useMutation({
    mutationFn: (params: CrmProjeGuncelleParams) => gorevService.projeUpdate(params),
    onSuccess: yenile,
  });
}

export function useDurumCrmProje() {
  const yenile = useProjeYenile();
  return useMutation({
    mutationFn: ({ IDCrmProje, Durum }: { IDCrmProje: DbId; Durum: CrmProjeDurum }) =>
      gorevService.projeDurum(IDCrmProje, Durum),
    onSuccess: yenile,
  });
}

export function useDeleteCrmProje() {
  const yenile = useProjeYenile();
  return useMutation({
    mutationFn: (IDCrmProje: DbId) => gorevService.projeDelete(IDCrmProje),
    onSuccess: yenile,
  });
}

/* ---------------- Görev ---------------- */

/** Döner: { IDCrmGorev, IDAjanda }. */
export function useInsertCrmGorev() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevKaydetParams) => gorevService.insert(params),
    onSuccess: yenile,
  });
}

export function useUpdateCrmGorev() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevGuncelleParams) => gorevService.update(params),
    onSuccess: yenile,
  });
}

/**
 * Durum değiştirir. Pano'da kart sunucu cevabını beklemeden taşınsın diye
 * listelerde iyimser güncellenir; hata olursa önceki hâline döner.
 */
export function useDurumCrmGorev() {
  const queryClient = useQueryClient();
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevDurumParams) => gorevService.durum(params),
    onMutate: async ({ IDCrmGorev, Durum }) => {
      await queryClient.cancelQueries({ queryKey: [CRM_GOREV_LIST_QUERY_KEY] });
      const onceki = queryClient.getQueriesData<CrmGorevRow[]>({ queryKey: [CRM_GOREV_LIST_QUERY_KEY] });
      queryClient.setQueriesData<CrmGorevRow[]>({ queryKey: [CRM_GOREV_LIST_QUERY_KEY] }, (liste) =>
        liste?.map((g) => (String(g.IDCrmGorev) === String(IDCrmGorev) ? { ...g, Durum } : g)),
      );
      return { onceki };
    },
    onError: (_err, _params, ctx) => {
      for (const [key, data] of ctx?.onceki ?? []) queryClient.setQueryData(key, data);
    },
    onSettled: yenile,
  });
}

export function useMaddelerCrmGorev() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevMaddelerParams) => gorevService.maddeler(params),
    onSuccess: yenile,
  });
}

export function useDeleteCrmGorev() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (IDCrmGorev: DbId) => gorevService.delete(IDCrmGorev),
    onSuccess: yenile,
  });
}

/* ---------------- Yorum ---------------- */

export function useInsertCrmGorevYorum() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevYorumKaydetParams) => gorevService.yorumInsert(params),
    onSuccess: yenile,
  });
}

export function useUpdateCrmGorevYorum() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevYorumGuncelleParams) => gorevService.yorumUpdate(params),
    onSuccess: yenile,
  });
}

export function useDeleteCrmGorevYorum() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (IDCrmGorevYorum: DbId) => gorevService.yorumDelete(IDCrmGorevYorum),
    onSuccess: yenile,
  });
}

/* ---------------- Belge ---------------- */

export function useInsertCrmGorevDosya() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (params: CrmGorevDosyaKaydetParams) => gorevService.dosyaInsert(params),
    onSuccess: yenile,
  });
}

export function useDeleteCrmGorevDosya() {
  const yenile = useGorevYenile();
  return useMutation({
    mutationFn: (IDCrmGorevDosya: DbId) => gorevService.dosyaDelete(IDCrmGorevDosya),
    onSuccess: yenile,
  });
}
