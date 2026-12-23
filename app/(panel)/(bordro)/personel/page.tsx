import { Suspense } from "react";
import Personel from "@/modules/bordro/components/personel/Personel";

// useTabParam (useSearchParams) prerender için Suspense ister.
export default function PersonelPage() {
  return (
    <Suspense>
      <Personel />
    </Suspense>
  );
}
