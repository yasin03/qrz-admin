import { useMutation } from "@tanstack/react-query";

import { downloadBlob } from "@/components/export/types";
import {
  belgeService,
  type BelgeIndirParams,
  type BelgeTopluIndirParams,
} from "@/modules/bordro/services/belge.service";

/** Özlük belgesini personel verisiyle doldurup tarayıcıda indirir. */
export function useBelgeIndir() {
  return useMutation({
    mutationFn: async (params: BelgeIndirParams) => {
      const { blob, dosyaAdi } = await belgeService.belgeIndir(params);
      downloadBlob(blob, dosyaAdi);
    },
  });
}

/** Birden fazla personelin belgesini tek .zip olarak indirir. */
export function useBelgeTopluIndir() {
  return useMutation({
    mutationFn: async (params: BelgeTopluIndirParams) => {
      const { blob, dosyaAdi } = await belgeService.belgeTopluIndir(params);
      downloadBlob(blob, dosyaAdi);
    },
  });
}
