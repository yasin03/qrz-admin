import { Suspense } from "react";
import GorevlerPage from "@/modules/crm/components/gorevler/Gorevler";

// Sayfa durumu adreste (useSearchParams); prerender için Suspense ister.
const Page = () => {
  return (
    <Suspense>
      <GorevlerPage />
    </Suspense>
  );
};

export default Page;
