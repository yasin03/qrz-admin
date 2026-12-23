"use client";
import {
  FileArchive,
  Hospital,
  ListChevronsUpDown,
  Pencil,
  Smartphone,
  Trash2,
  UserCog,
} from "lucide-react";

import { SideDrawer, useLastDefined } from "@/components/customs/SideDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PersonelListItem } from "@/modules/bordro/types/personel";
import { PersonelDetayContent } from "./PersonelDetayDialog";

type Props = {
  personel: PersonelListItem | null;
  grupAdi?: string;
  onOpenChange: (open: boolean) => void;
  /** Satır menüsündeki (RowActions) işlemlerin aynısı */
  onDuzenle: (personel: PersonelListItem) => void;
  onDetay: (personel: PersonelListItem) => void;
  onKullaniciAyarlari: (personel: PersonelListItem) => void;
  onOzlukBelgeleri: (personel: PersonelListItem) => void;
  /** Aktif personelde SGK çıkış, pasifte SGK giriş */
  onSgk: (personel: PersonelListItem) => void;
  onAktivasyonResetle: (personel: PersonelListItem) => void;
  onDelete: (id: string) => void;
};

const PersonelDrawer = ({
  personel: seciliPersonel,
  grupAdi,
  onOpenChange,
  onDuzenle,
  onDetay,
  onKullaniciAyarlari,
  onOzlukBelgeleri,
  onSgk,
  onAktivasyonResetle,
  onDelete,
}: Props) => {
  const personel = useLastDefined(seciliPersonel);
  if (!personel) return null;

  return (
    <SideDrawer
      open={!!seciliPersonel}
      onOpenChange={onOpenChange}
      title={personel.AdSoyad}
      badge={
        <Badge variant={personel.Durum ? "success" : "danger"}>
          {personel.Durum ? "Aktif" : "Pasif"}
        </Badge>
      }
      description={[`Sicil No: ${personel.SicilNo}`, personel.BolumAdi]
        .filter(Boolean)
        .join(" · ")}
      bodyClassName="space-y-3"
      size="lg"
      footer={
        // Üstte yardımcı işlemler, altta ana işlemler; her satır tam genişlik
        <div className="flex w-full flex-col gap-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              appearance="outline"
              onClick={() => onOzlukBelgeleri(personel)}
            >
              <FileArchive />
              Özlük Belgeleri
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              appearance="outline"
              onClick={() => onKullaniciAyarlari(personel)}
            >
              <UserCog />
              Kullanıcı Ayarları
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              appearance="outline"
              onClick={() => onSgk(personel)}
            >
              <Hospital />
              {personel.Durum ? "SGK Çıkış" : "SGK Giriş"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              appearance="outline"
              onClick={() => onAktivasyonResetle(personel)}
            >
              <Smartphone />
              Aktivasyon Resetle
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="secondary"
              appearance="outline"
              onClick={() => onDetay(personel)}
            >
              <ListChevronsUpDown />
              Detay
            </Button>
            <Button type="button" onClick={() => onDuzenle(personel)}>
              <Pencil />
              Düzenle
            </Button>
            <Button
              type="button"
              variant="danger"
              appearance="outline"
              onClick={() => onDelete(personel.IDSubePersonel)}
            >
              <Trash2 />
              Sil
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-wrap gap-1.5">
        <Badge
          variant={personel.CalismaDurumu === "ÇALISIYOR" ? "success" : "gray"}
        >
          {personel.CalismaDurumu}
        </Badge>
        <Badge variant={personel.Cinsiyet === "ERKEK" ? "blue" : "pink"}>
          {personel.Cinsiyet}
        </Badge>
        {(grupAdi || personel.PersonelGrubu) && (
          <Badge variant="secondary">{grupAdi || personel.PersonelGrubu}</Badge>
        )}
      </div>

      <PersonelDetayContent id={personel.IDSubePersonel} hideSummary />
    </SideDrawer>
  );
};

export default PersonelDrawer;
