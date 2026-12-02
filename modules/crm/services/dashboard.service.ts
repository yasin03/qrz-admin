import api from "@/lib/axios";
import type { CrmDashboardOzet } from "@/modules/crm/types/dashboard";

const DASHBOARD_ENDPOINT = "/api/crm-dashboard";

// IDKullanici ve IDSirket route'ta her zaman session'dan set ediliyor.
async function post<T>(type: string, params: object = {}): Promise<T> {
  const { data } = await api.post(DASHBOARD_ENDPOINT, { type, params });
  return data as T;
}

export const dashboardService = {
  /** KPI, son 6 ay serisi ve aksiyon listeleri (tek çağrı). */
  ozet: () => post<CrmDashboardOzet>("SELECT_OZET"),
};
