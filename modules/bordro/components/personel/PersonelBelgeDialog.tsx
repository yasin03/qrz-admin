"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  Check,
  Download,
  FileText,
  FolderOpen,
  Loader2,
  Search,
} from "lucide-react";

import { Button } from "@/components/ui/button";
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
import {
  BELGE_DATA,
  BELGE_YIL_SECENEKLERI,
  belgeDonemVarsayilan,
  type BelgeDonemForm,
} from "@/modules/bordro/lib/belgeler";
import { useBelgeIndir } from "@/modules/bordro/hooks/use-belge";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Belgesi hazırlanacak personel; null → dialog kapalı */
  personel: { IDSubePersonel: string; AdSoyad: string } | null;
};

/** Personel için özlük belgesi seçip, personel verisiyle doldurulmuş halini indirme. */
export default function PersonelBelgeDialog({
  open,
  onOpenChange,
  personel,
}: Props) {
  const [arama, setArama] = useState("");
  const [seciliKey, setSeciliKey] = useState<string | null>(null);
  const belgeIndir = useBelgeIndir();
  const donemForm = useForm<BelgeDonemForm>({
    defaultValues: belgeDonemVarsayilan(),
  });

  // Her açılışta temiz başlasın (effect yerine önceki değer kalıbı)
  const [oncekiOpen, setOncekiOpen] = useState(open);
  if (open !== oncekiOpen) {
    setOncekiOpen(open);
    if (open) {
      setArama("");
      setSeciliKey(null);
      donemForm.reset(belgeDonemVarsayilan());
    }
  }

  const belgeler = useMemo(() => {
    const query = normalize(arama.trim());
    if (!query) return BELGE_DATA;
    return BELGE_DATA.filter((belge) => normalize(belge.label).includes(query));
  }, [arama]);

  const seciliBelge = BELGE_DATA.find((belge) => belge.key === seciliKey);

  const handleIndir = async () => {
    if (!seciliBelge || !personel) return;
    const donem = seciliBelge.donemli ? donemForm.getValues() : undefined;

    try {
      await belgeIndir.mutateAsync({
        BelgeKodu: seciliBelge.key,
        IDSubePersonel: personel.IDSubePersonel,
        Yil: donem?.Yil,
        Ay: donem?.Ay,
      });
      toast.success(`"${seciliBelge.label}" indirildi.`);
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
          <DialogTitle>Özlük Belgeleri</DialogTitle>
          <DialogDescription>
            {personel?.AdSoyad
              ? `${personel.AdSoyad} için indirilecek belgeyi seçin.`
              : "İndirilecek belgeyi seçin."}
          </DialogDescription>
        </DialogHeader>

        <Input
          placeholder="Belge ara..."
          value={arama}
          onChange={(e) => setArama(e.target.value)}
          startIcon={<Search className="size-4" />}
        />

        <div className="-mx-1 max-h-[50svh] min-h-40 overflow-y-auto px-1">
          {belgeler.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <FolderOpen className="size-8 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">Belge bulunamadı.</p>
            </div>
          ) : (
            <div className="space-y-1.5" role="listbox" aria-label="Belgeler">
              {belgeler.map((belge) => {
                const secili = belge.key === seciliKey;
                return (
                  <button
                    key={belge.key}
                    type="button"
                    role="option"
                    aria-selected={secili}
                    onClick={() => setSeciliKey(belge.key)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:border-primary/40 hover:bg-muted/50",
                      secili && "border-primary bg-primary/5 hover:bg-primary/5",
                    )}
                  >
                    <FileText
                      className={cn(
                        "size-4 shrink-0",
                        secili ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span className="flex-1">{belge.label}</span>
                    {secili && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {seciliBelge?.donemli && (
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
            disabled={!seciliBelge || belgeIndir.isPending}
            onClick={handleIndir}
          >
            {belgeIndir.isPending ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Download />
            )}
            İndir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
