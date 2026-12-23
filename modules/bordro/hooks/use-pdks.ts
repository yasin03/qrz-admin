"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/lib/axios";
import {
  BolumVardiyaInsertInput,
  BolumVardiyaSaat,
  BolumVardiyaUpdateInput,
  PDKSDetaySelectResponseType,
  PDKSKendiSelectRequestType,
  PDKSKendiSelectResponseType,
  PDKSUpdateInput,
  PDKSUpdateResponseType,
  PDKSDeleteInput,
  PDKSDeleteResponseType,
  PDKSSelectRequestType,
  PDKSSelectResponseType,
  SubeVardiyaInsertInput,
  SubeVardiyaSaat,
  SubeVardiyaUpdateInput,
} from "@/modules/bordro/types/pdks";

const ENDPOINT = "/api/pdks";
const SUBE_QUERY_KEY = "sube-vardiya-saat";
const BOLUM_QUERY_KEY = "bolum-vardiya-saat";
const DETAY_QUERY_KEY = "pdks-detay";
const PDKS_LIST_QUERY_KEY = "pdks-list";
const PDKS_KENDI_QUERY_KEY = "pdks-kendi";

export function usePdksList(params: PDKSSelectRequestType, enabled = true) {
  return useQuery({
    queryKey: [
      PDKS_LIST_QUERY_KEY,
      params.IDSube,
      params.IDBolum,
      params.Tarih,
    ],
    queryFn: async () => {
      const { data } = await api.post<PDKSSelectResponseType[]>(ENDPOINT, {
        type: "SELECT_PDKS",
        ...params,
      });

      return data;
    },
    enabled,
    staleTime: 5 * 60 * 1000, // 5 dakika
  });
}

// Personelin kendi aylık kayıtları - IDSubePersonel route'ta session'dan alınır
export function usePdksKendi(
  params: PDKSKendiSelectRequestType,
  enabled = true,
) {
  return useQuery({
    queryKey: [PDKS_KENDI_QUERY_KEY, params.Yil, params.Ay],
    queryFn: async () => {
      const { data } = await api.post<PDKSKendiSelectResponseType[]>(
        ENDPOINT,
        {
          type: "SELECT_PDKS_KENDI",
          ...params,
        },
      );

      return data;
    },
    enabled: enabled && Boolean(params.Yil) && Boolean(params.Ay),
    staleTime: 5 * 60 * 1000, // 5 dakika
  });
}

export function usePdksDetay(
  idSubePersonelSaat: string | number | null,
  enabled = true,
) {
  return useQuery({
    queryKey: [DETAY_QUERY_KEY, idSubePersonelSaat],
    queryFn: async () => {
      const { data } = await api.post<PDKSDetaySelectResponseType[]>(ENDPOINT, {
        type: "SELECT_PDKS_DETAY",
        IDSubePersonelSaat: idSubePersonelSaat,
      });

      return data;
    },
    enabled: enabled && idSubePersonelSaat !== null,
    staleTime: 5 * 60 * 1000, // 5 dakika
  });
}

// Giriş/Çıkış saati güncelleme - tek hücre veya seçili satırlar için toplu.
// Başarılıysa prosedür { test: 1 } döner.
// Tek kaydın saatini günceller. Çıkış saati yazılınca SP o satırın sürelerini de hesaplar.
async function pdksSaatGuncelle(payload: PDKSUpdateInput) {
  const { data } = await api.post<PDKSUpdateResponseType | PDKSUpdateResponseType[]>(ENDPOINT, {
    type: "UPDATE_PDKS",
    ...payload,
  });

  // Prosedür sonucu tek satırlık dizi olarak gelebilir
  const result = Array.isArray(data) ? data[0] : data;

  if (Number(result?.test) !== 1) {
    throw new Error("Saat güncellenemedi.");
  }

  return result;
}

export function useUpdatePdksSaat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: pdksSaatGuncelle,
    // Hata olsa da liste yenilenir: SP saati yazıp sonraki adımda hata verirse
    // ekran veritabanıyla uyumsuz kalmasın.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [PDKS_LIST_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [DETAY_QUERY_KEY] });
    },
  });
}

const TOPLU_ESZAMANLI_ISTEK = 5;

export type PdksTopluSaatInput = Omit<PDKSUpdateInput, "IDSubePersonelSaat"> & {
  IDler: string[];
};

export type PdksTopluSaatSonuc = { toplam: number; basarisiz: string[] };

/**
 * Seçili kayıtların saatini toplu günceller.
 *
 * SP birleşik ID ("12-15-18") ile saati yazabiliyor ama çıkışta süre hesaplamasını
 * yapamıyor (hata veriyor, süreler boş kalıyor). Bu yüzden her kayıt, tek hücre
 * tıklamasıyla aynı şekilde ayrı istekle güncellenir; aynı anda en fazla
 * TOPLU_ESZAMANLI_ISTEK istek gider. Başarısız olanlar sonuçta döner.
 */
export function useTopluUpdatePdksSaat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ IDler, Yon, Saat }: PdksTopluSaatInput): Promise<PdksTopluSaatSonuc> => {
      const kuyruk = [...IDler];
      const basarisiz: string[] = [];

      const calisan = async () => {
        while (kuyruk.length > 0) {
          const id = kuyruk.shift()!;
          try {
            await pdksSaatGuncelle({ IDSubePersonelSaat: id, Yon, Saat });
          } catch {
            basarisiz.push(id);
          }
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(TOPLU_ESZAMANLI_ISTEK, IDler.length) }, calisan),
      );
      return { toplam: IDler.length, basarisiz };
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: [PDKS_LIST_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [DETAY_QUERY_KEY] });
    },
  });
}

// Personelin o güne ait tüm giriş/çıkış verilerini temizler - tek kayıt veya toplu.
// Başarılıysa prosedür { test: 1 }, başarısızsa { test: 0 } döner.
export function useDeletePdks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PDKSDeleteInput) => {
      const { data } = await api.post<
        PDKSDeleteResponseType | PDKSDeleteResponseType[]
      >(ENDPOINT, {
        type: "DELETE_PDKS",
        ...payload,
      });

      // Prosedür sonucu tek satırlık dizi olarak gelebilir
      const result = Array.isArray(data) ? data[0] : data;

      if (Number(result?.test) !== 1) {
        throw new Error("Kayıtlar temizlenemedi.");
      }

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PDKS_LIST_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [DETAY_QUERY_KEY] });
    },
  });
}

// ---- Şube Vardiya Ayar -------------------------------------------------------------

/**
 * Oturumdaki şubenin vardiya tanımları. Hook dışında (ör. aktarım anında
 * queryClient.fetchQuery ile) aynı cache'i kullanmak için ayrı tanım.
 */
export function subeVardiyaListQuery() {
  return {
    queryKey: [SUBE_QUERY_KEY],
    queryFn: async () => {
      const { data } = await api.post<SubeVardiyaSaat[]>(ENDPOINT, {
        type: "SELECT_PDKS_SUBE",
      });
      return data;
    },
    staleTime: 5 * 60 * 1000, // 5 dakika
  };
}

export function useSubeVardiyaList(enabled = true) {
  return useQuery({ ...subeVardiyaListQuery(), enabled });
}

export function useInsertSubeVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SubeVardiyaInsertInput) => {
      const { data } = await api.post(ENDPOINT, {
        type: "INSERT_PDKS_SUBE",
        ...payload,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SUBE_QUERY_KEY] });
    },
  });
}

export function useUpdateSubeVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SubeVardiyaUpdateInput) => {
      const { data } = await api.post(ENDPOINT, {
        type: "UPDATE_PDKS_SUBE",
        ...payload,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SUBE_QUERY_KEY] });
    },
  });
}

export function useDeleteSubeVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { IDSubeVardiyaSaat: number }) => {
      const { data } = await api.post(ENDPOINT, {
        type: "DELETE_PDKS_SUBE",
        ...payload,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SUBE_QUERY_KEY] });
    },
  });
}

// ---- Bölüm --------------------------------------------------------------

export function useBolumVardiyaList(idBolum: number | null, enabled = true) {
  return useQuery({
    queryKey: [BOLUM_QUERY_KEY, idBolum],
    queryFn: async () => {
      const { data } = await api.post<BolumVardiyaSaat[]>(ENDPOINT, {
        type: "SELECT_PDKS_BOLUM",
        IDBolum: idBolum,
      });
      return data;
    },
    enabled: enabled && idBolum !== null,
    staleTime: 5 * 60 * 1000, // 5 dakika
  });
}

export function useInsertBolumVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BolumVardiyaInsertInput) => {
      const { data } = await api.post(ENDPOINT, {
        type: "INSERT_PDKS_BOLUM",
        ...payload,
      });
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [BOLUM_QUERY_KEY, variables.IDBolum],
      });
    },
  });
}

export function useUpdateBolumVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: BolumVardiyaUpdateInput) => {
      const { data } = await api.post(ENDPOINT, {
        type: "UPDATE_PDKS_BOLUM",
        ...payload,
      });
      return data;
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({
        queryKey: [BOLUM_QUERY_KEY, variables.IDBolum],
      });
    },
  });
}

export function useDeleteBolumVardiya() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { IDBolumVardiyaSaat: number }) => {
      const { data } = await api.post(ENDPOINT, {
        type: "DELETE_PDKS_BOLUM",
        ...payload,
      });
      return data;
    },
    onSuccess: () => {
      // hangi IDBolum'a ait olduğunu bilmiyoruz, tüm bölüm sorgularını geçersiz kıl
      queryClient.invalidateQueries({ queryKey: [BOLUM_QUERY_KEY] });
    },
  });
}
