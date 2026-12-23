"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileText, FolderOpen, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useRole } from "@/stores/auth-store";
import { BELGE_DATA, type Belge } from "@/modules/bordro/lib/belgeler";
import BelgePersonelDialog from "./BelgePersonelDialog";

const Belgeler = () => {
  const [search, setSearch] = useState("");
  const { isPersonel } = useRole();
  const [seciliBelge, setSeciliBelge] = useState<Belge | null>(null);

  const filteredBelgeler = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("tr");
    if (!query) return BELGE_DATA;
    return BELGE_DATA.filter((belge) =>
      belge.label.toLocaleLowerCase("tr").includes(query),
    );
  }, [search]);

  // Yönetici personel seçip doldurulmuş belgeyi indirir. Belge API'si
  // personel rolüne kapalı olduğu için personelde şimdilik bilgi verilir.
  const handleDownload = (belge: Belge) => {
    if (isPersonel) {
      toast.info(`"${belge.label}" indirme özelliği yakında aktif olacak.`);
      return;
    }
    setSeciliBelge(belge);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold sm:text-2xl">Belge Yönetimi</h1>
          <p className="text-sm text-muted-foreground">
            İhtiyacınız olan belgeyi seçerek indirebilirsiniz.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <Input
            placeholder="Belge ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startIcon={<Search className="size-4" />}
          />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {filteredBelgeler.length} belge listeleniyor
      </p>

      {filteredBelgeler.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-16 text-center">
          <FolderOpen className="size-10 text-muted-foreground" />
          <p className="font-medium">Belge bulunamadı</p>
          <p className="text-sm text-muted-foreground">
            Farklı bir arama terimi deneyin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {filteredBelgeler.map((belge) => (
            <button
              key={belge.key}
              type="button"
              onClick={() => handleDownload(belge)}
              className="cursor-pointer group flex items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <FileText className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="line-clamp-2 text-sm/snug font-medium"
                  title={belge.label}
                >
                  {belge.label}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Belge şablonu
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground">
                <Download className="size-4" />
              </div>
            </button>
          ))}
        </div>
      )}

      <BelgePersonelDialog
        open={seciliBelge !== null}
        onOpenChange={(open) => !open && setSeciliBelge(null)}
        belge={seciliBelge}
      />
    </div>
  );
};

export default Belgeler;
