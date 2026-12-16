import { useEffect, useState } from "react";

/**
 * Değer `ms` boyunca değişmeden kalınca döner (debounce). Yazarken her tuşta
 * sunucuya istek atılmasın diye (ör. e-posta önizlemesi).
 */
export function useGecikmeliDeger<T>(deger: T, ms = 400): T {
  const [gecikmeli, setGecikmeli] = useState(deger);
  useEffect(() => {
    const zamanlayici = setTimeout(() => setGecikmeli(deger), ms);
    return () => clearTimeout(zamanlayici);
  }, [deger, ms]);
  return gecikmeli;
}
