"use client";

import { CalendarClock, FileText, HandCoins, Landmark } from "lucide-react";

import RaporlarLayout from "@/modules/bordro/components/raporlar/RaporlarLayout";
import type { RaporNavItem } from "@/modules/bordro/components/raporlar/RaporlarNav";

// Yeni CRM raporu buraya eklenir. İkon bileşenleri sunucu layout'undan
// istemciye prop olarak geçemediği için liste bu istemci bileşeninde durur.
const CRM_RAPOR_NAV: RaporNavItem[] = [
  { href: "/crm/raporlar/satis", label: "Satış Raporu", icon: HandCoins },
  { href: "/crm/raporlar/teklif", label: "Teklif Raporu", icon: FileText },
  { href: "/crm/raporlar/tahsilat", label: "Tahsilat ve Alacak", icon: Landmark },
  { href: "/crm/raporlar/paket-bitis", label: "Paket Bitiş", icon: CalendarClock },
];

const CrmRaporlarLayout = ({ children }: { children: React.ReactNode }) => (
  <RaporlarLayout navItems={CRM_RAPOR_NAV}>{children}</RaporlarLayout>
);

export default CrmRaporlarLayout;
