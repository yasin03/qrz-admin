"use client";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import PersonelListesi from "@/modules/bordro/components/personel/PersonelListesi";
import Ozluk from "@/modules/bordro/components/ozluk/Ozluk";
import { useRole } from "@/stores/auth-store";
import { useTabParam } from "@/hooks/use-tab-param";

const TABS = ["personel", "ozluk"] as const;
// Personel kullanıcısı yalnızca kendi özlük bilgilerini görür.
const PERSONEL_TABS = ["ozluk"] as const;

const PersonelPage = () => {
  const { isPersonel } = useRole();
  const [activeTab, setActiveTab] = useTabParam(
    isPersonel ? PERSONEL_TABS : TABS,
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold sm:text-2xl">
          {isPersonel ? "Özlük Bilgilerim" : "Personel Yönetimi"}
        </h1>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {!isPersonel && (
          <div className="flex items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="personel">Personel Listesi</TabsTrigger>
              <TabsTrigger value="ozluk">Özlük Bilgileri</TabsTrigger>
            </TabsList>
          </div>
        )}

        {!isPersonel && (
          <TabsContent value="personel">
            <PersonelListesi />
          </TabsContent>
        )}

        <TabsContent value="ozluk">
          <Ozluk />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default PersonelPage;
