"use client";

import { useState } from "react";
import { toast } from "sonner";

import { parseSaat } from "./SaatSecici";

type Props = {
  /** Hücredeki mevcut saat ("HH:mm" ya da boş) */
  baslangic: string;
  /** Geçerli saat ("HH:mm") ile Enter'a basılınca çağrılır */
  onSubmit: (saat: string) => void;
  /** Escape veya odak kaybında çağrılır */
  onCancel: () => void;
};

/**
 * Hücre içinde direkt saat yazma alanı. "0815", "815", "8:15" → 08:15.
 * Peş peşe farklı dakikalarda giriş yapılırken seçiciyi değiştirmeden
 * hızlı kayıt için kullanılır. Geçersiz değerde alan açık kalır.
 */
export default function HizliSaatInput({
  baslangic,
  onSubmit,
  onCancel,
}: Props) {
  const [draft, setDraft] = useState("");

  return (
    <input
      autoFocus
      value={draft}
      inputMode="numeric"
      maxLength={5}
      placeholder={baslangic || "SS:dd"}
      aria-label="Saat"
      onChange={(e) => setDraft(e.target.value.replace(/[^\d:]/g, ""))}
      onBlur={onCancel}
      // satıra tıklama / klavye davranışları tetiklenmesin
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") {
          e.preventDefault();
          const parsed = parseSaat(draft);
          if (!parsed) {
            toast.error("Geçerli bir saat girin (ör. 0815)");
            return;
          }
          onSubmit(parsed);
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancel();
        }
      }}
      className="h-7 w-16 rounded-md border border-primary bg-background px-1 text-center text-sm tabular-nums outline-none ring-2 ring-primary/20"
    />
  );
}
