"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Download, Loader2, Search, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/forms";
import { AY_DATA } from "@/constants/data";
import { cn, normalize } from "@/lib/utils";
import { useCurrentContext } from "@/modules/core/hooks/use-context";
import { usePersonelListesi } from "@/modules/bordro/hooks/use-personel";
import {
  useBelgeIndir,
  useBelgeTopluIndir,
} from "@/modules/bordro/hooks/use-belge";
import {
  BELGE_YIL_SECENEKLERI,
  belgeDonemVarsayilan,
  type Belge,
  type BelgeDonemForm,
} from "@/modules/bordro/lib/belgeler";
import type { PersonelListItem } from "@/modules/bordro/types/personel";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** İndirilecek belge; null → dialog kapalı */
  belge: Belge | null;
};

/**
 * Belgeler sayfasında seçilen belge için personel seçimi. Tek personel
 * seçilirse .docx, birden fazlaysa her personele bir .docx içeren .zip iner.
 */
export default function BelgePersonelDialog({ open, onOpenChange, belge }: Props) {
  const [arama, setArama] = useState("");
  const [seciliIdler, setSeciliIdler] = useState<Set<string>>(new Set());
  const belgeIndir = useBelgeIndir();
  const belgeTopluIndir = useBelgeTopluIndir();
  const indiriliyor = belgeIndir.isPending || belgeTopluIndir.isPending;
  const donemForm = useForm<BelgeDonemForm>({
    defaultValues: belgeDonemVarsayilan(),
  });

  // Her açılışta temiz başlasın (effect yerine önceki değer kalıbı)
  const [oncekiOpen, setOncekiOpen] = useState(open);
  if (open !== oncekiOpen) {
    setOncekiOpen(open);
    if (open) {
      setArama("");
      setSeciliIdler(new Set());
      donemForm.reset(belgeDonemVarsayilan());
    }
  }

  // Personel listesindeki gibi seçili şubenin tüm personeli (pasifler dahil:
  // İbraname gibi belgeler işten ayrılanlar için hazırlanır)
  const { data: context } = useCurrentContext();
  const { data: personelListesi = [], isLoading } = usePersonelListesi(
    open && context?.IDSube
      ? { IDSube: context.IDSube, IDBolum: "", Durum: "", DurumTarihi: "" }
      : null,
  );

  // Aktifler başta, pasifler sonda
  const personeller = useMemo(
    () =>
      [...(personelListesi as PersonelListItem[])].sort(
        (a, b) => Number(Boolean(b.Durum)) - Number(Boolean(a.Durum)),
      ),
    [personelListesi],
  );

  const gorunenler = useMemo(() => {
    const query = normalize(arama.trim());
    if (!query) return personeller;
    return personeller.filter((p) =>
      [p.AdSoyad, p.SicilNo, p.TcKimlikNo].some((alan) =>
        normalize(String(alan ?? "")).includes(query),
      ),
    );
  }, [personeller, arama]);

  const gorunenIdler = gorunenler.map((p) => String(p.IDSubePersonel));
  const gorunenSeciliSayisi = gorunenIdler.filter((id) => seciliIdler.has(id)).length;
  const tumuSecili =
    gorunenIdler.length > 0 && gorunenSeciliSayisi === gorunenIdler.length;

  const secimDegistir = (id: string) =>
    setSeciliIdler((onceki) => {
      const yeni = new Set(onceki);
      if (yeni.has(id)) yeni.delete(id);
      else yeni.add(id);
      return yeni;
    });

  // Arama varken yalnızca görünenleri seçer / bırakır
  const tumunuDegistir = () =>
    setSeciliIdler((onceki) => {
      const yeni = new Set(onceki);
      gorunenIdler.forEach((id) => (tumuSecili ? yeni.delete(id) : yeni.add(id)));
      return yeni;
    });

  const handleIndir = async () => {
    if (!belge || seciliIdler.size === 0) return;
    const donem = belge.donemli ? donemForm.getValues() : {};
    const idler = [...seciliIdler];

    try {
      if (idler.length === 1) {
        await belgeIndir.mutateAsync({
          BelgeKodu: belge.key,
          IDSubePersonel: idler[0],
          ...donem,
        });
      } else {
        await belgeTopluIndir.mutateAsync({
          BelgeKodu: belge.key,
          IDSubePersonelListesi: idler,
          ...donem,
        });
      }
      toast.success(
        idler.length === 1
          ? `"${belge.label}" indirildi.`
          : `${idler.length} personelin "${belge.label}" belgesi indirildi.`,
      );
      onOpenChange(false);
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "Belge oluşturulamadı.",
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{belge?.label}</DialogTitle>
          <DialogDescription>
            Belgesi hazırlanacak personelleri seçin. Birden fazla seçerseniz
            belgeler tek ZIP dosyası olarak iner.
          </DialogDescription>
        </DialogHeader>

        {belge?.donemli && (
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3">
            <FormSelect
              control={donemForm.control}
              name="Yil"
              label="Yıl"
              options={BELGE_YIL_SECENEKLERI}
              valueKey="value"
              labelKey="label"
            />
            <FormSelect
              control={donemForm.control}
              name="Ay"
              label="Ay"
              options={AY_DATA}
              valueKey="value"
              labelKey="label"
            />
          </div>
        )}

        <Input
          placeholder="Ad Soyad, Sicil No veya TC Kimlik No ara..."
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          startIcon={<Search className="size-4" />}
        />

        <div className="flex items-center justify-between gap-2 px-1 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={tumuSecili}
              onCheckedChange={tumunuDegistir}
              disabled={gorunenIdler.length === 0}
            />
            {arama ? "Görünenlerin tümünü seç" : "Tümünü seç"}
          </label>
          <span className="text-muted-foreground">
            {seciliIdler.size} / {personeller.length} seçili
          </span>
        </div>

        <div className="-mx-1 max-h-[45svh] min-h-40 overflow-y-auto px-1">
          {isLoading ? (
            <div className="flex h-40 items-center justify-center text-muted-foreground">
              <Loader2 className="size-5 animate-spin" />
            </div>
          ) : gorunenler.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-center">
              <Users className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {personeller.length === 0
                  ? "Personel bulunamadı."
                  : "Aramaya uyan personel yok."}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {gorunenler.map((p) => {
                const id = String(p.IDSubePersonel);
                const secili = seciliIdler.has(id);
                return (
                  <label
                    key={id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors hover:bg-muted/50",
                      secili && "border-primary bg-primary/5 hover:bg-primary/5",
                    )}
                  >
                    <Checkbox
                      checked={secili}
                      onCheckedChange={() => secimDegistir(id)}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.AdSoyad}</p>
                      <p className="text-xs text-muted-foreground">
                        {[p.SicilNo, p.BolumAdi].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {!p.Durum && <Badge variant="danger">Pasif</Badge>}
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="secondary"
            appearance="outline"
            onClick={() => onOpenChange(false)}
          >
            Vazgeç
          </Button>
          <Button
            type="button"
            disabled={seciliIdler.size === 0 || indiriliyor}
            onClick={handleIndir}
          >
            {indiriliyor ? <Loader2 className="animate-spin" /> : <Download />}
            {seciliIdler.size > 1 ? `İndir (${seciliIdler.size})` : "İndir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
