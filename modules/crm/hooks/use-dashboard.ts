import { useQuery } from "@tanstack/react-query";

import { dashboardService } from "@/modules/crm/services/dashboard.service";

/**
 * "dashboard" ile başlar: provider her başarılı mutasyonda ["dashboard"]'u
 * invalidate ettiği için CRM'deki kayıtlar dashboard'u kendiliğinden tazeler.
 */
export const CRM_DASHBOARD_QUERY_KEY = ["dashboard", "crm"] as const;

/** CRM dashboard özeti (/crm). */
export function useCrmDashboard(enabled = true) {
  return useQuery({
    queryKey: CRM_DASHBOARD_QUERY_KEY,
    queryFn: () => dashboardService.ozet(),
    enabled,
    staleTime: 60 * 1000,
    meta: { hataMesaji: "Dashboard verileri alınamadı." },
  });
}
