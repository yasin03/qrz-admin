"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { CrmGorevMadde } from "@/modules/crm/types/gorev";

type Props = {
  maddeler: CrmGorevMadde[];
  /** Her değişiklikte tüm liste verilir (drawer'da SP'ye tamamı yazılır). */
  onChange: (maddeler: CrmGorevMadde[]) => void;
  /** false → sadece okunur (yetkisi olmayan kullanıcı). */
  duzenlenebilir?: boolean;
  disabled?: boolean;
};

/** Alt maddeler: ekle, işaretle, sil; üstte ilerleme çubuğu. */
export function GorevMaddeleri({ maddeler, onChange, duzenlenebilir = true, disabled }: Props) {
  const [yeni, setYeni] = useState("");

  const tamam = maddeler.filter((m) => m.Tamam).length;
  const yuzde = maddeler.length ? Math.round((tamam / maddeler.length) * 100) : 0;

  const ekle = () => {
    const metin = yeni.trim();
    if (!metin) return;
    onChange([...maddeler, { Metin: metin.slice(0, 500), Tamam: false }]);
    setYeni("");
  };

  return (
    <div className="space-y-2">
      {maddeler.length > 0 && (
        <div className="flex items-center gap-2">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full bg-primary transition-all", yuzde === 100 && "bg-green-600")}
              style={{ width: `${yuzde}%` }}
            />
          </div>
          <span className="text-xs text-muted-foreground tabular-nums">
            {tamam}/{maddeler.length}
          </span>
        </div>
      )}

      <ul className="space-y-1">
        {maddeler.map((m, i) => (
          <li key={i} className="group flex items-center gap-2 rounded-md px-1 py-1 hover:bg-muted/60">
            <Checkbox
              checked={m.Tamam}
              disabled={!duzenlenebilir || disabled}
              onCheckedChange={(v) =>
                onChange(maddeler.map((x, idx) => (idx === i ? { ...x, Tamam: v === true } : x)))
              }
              aria-label={m.Metin}
            />
            <span className={cn("min-w-0 flex-1 text-sm wrap-break-word", m.Tamam && "text-muted-foreground line-through")}>
              {m.Metin}
            </span>
            {duzenlenebilir && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onChange(maddeler.filter((_, idx) => idx !== i))}
                className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100 max-sm:opacity-100"
                aria-label={`${m.Metin} maddesini sil`}
              >
                <X className="size-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {duzenlenebilir && (
        <div className="flex items-center gap-2">
          <Input
            value={yeni}
            onChange={(e) => setYeni(e.target.value)}
            onKeyDown={(e) => {
              // Formun içinde Enter formu göndermesin; madde eklesin.
              if (e.key === "Enter") {
                e.preventDefault();
                ekle();
              }
            }}
            placeholder="Madde ekle..."
            maxLength={500}
            disabled={disabled}
            startIcon={<Plus className="size-4" />}
          />
        </div>
      )}
    </div>
  );
}
