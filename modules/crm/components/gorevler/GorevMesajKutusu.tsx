"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";

import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { EmojiSecici } from "@/modules/core/components/destek/EmojiSecici";
import type { CrmGorevYeniDosya } from "@/modules/crm/types/gorev";

import { MAX_GOREV_DOSYA_SAYISI, dosyalariOku, formatFileSize, resimMi } from "./gorev-dosya";

type Props = {
  value: string;
  onChange: (value: string) => void;
  dosyalar: CrmGorevYeniDosya[];
  onDosyalarChange: (dosyalar: CrmGorevYeniDosya[]) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  disabled?: boolean;
  /** Verilirse Ctrl/Cmd + Enter ile çağrılır. */
  onGonder?: () => void;
  /** Araç çubuğunun sağına (ör. Gönder butonu). */
  sagAksiyon?: ReactNode;
  /** Dosya okunurken gönderim engellensin diye. */
  onOkunuyorChange?: (okunuyor: boolean) => void;
  invalid?: boolean;
  id?: string;
  /** false → ataç, yapıştırma ve bırakma ile belge eklenmez (sadece metin + emoji). */
  dosyaEklenebilir?: boolean;
};

/**
 * Metin + emoji + belge girişi. Görev açıklamasında ve yorum yazarken kullanılır.
 * - Emoji imlecin olduğu yere eklenir (Destek ile aynı EmojiSecici).
 * - Ekran görüntüsü / dosya kutuya yapıştırılınca (Ctrl+V) ya da bırakılınca
 *   belge olarak eklenir; gönderimden önce önizlenir ve kaldırılabilir.
 */
export function GorevMesajKutusu({
  value,
  onChange,
  dosyalar,
  onDosyalarChange,
  placeholder,
  rows = 3,
  maxLength,
  disabled,
  onGonder,
  sagAksiyon,
  onOkunuyorChange,
  invalid,
  id,
  dosyaEklenebilir = true,
}: Props) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [okunuyor, setOkunuyor] = useState(false);
  const [suruklenen, setSuruklenen] = useState(false);

  // Okuma sırasında dosyalar prop'u değişebilir; en güncelini kullan.
  const dosyalarRef = useRef(dosyalar);
  useEffect(() => {
    dosyalarRef.current = dosyalar;
  }, [dosyalar]);

  const ekle = async (files: File[]) => {
    if (!files.length || disabled || !dosyaEklenebilir) return;
    setOkunuyor(true);
    onOkunuyorChange?.(true);
    try {
      const yeni = await dosyalariOku(files, dosyalarRef.current.length);
      if (yeni.length) onDosyalarChange([...dosyalarRef.current, ...yeni]);
    } finally {
      setOkunuyor(false);
      onOkunuyorChange?.(false);
    }
  };

  // Emoji imlecin olduğu yere (seçili metin varsa onun yerine) eklenir.
  const emojiEkle = (emoji: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const imlec = start + emoji.length;
    onChange(value.slice(0, start) + emoji + value.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(imlec, imlec);
    });
  };

  // Panoda dosya varsa (ekran görüntüsü, kopyalanan dosya) metin yerine belge eklenir.
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files);
    if (!files.length || !dosyaEklenebilir) return;
    e.preventDefault();
    void ekle(files);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    setSuruklenen(false);
    const files = Array.from(e.dataTransfer.files);
    if (!files.length || !dosyaEklenebilir) return;
    e.preventDefault();
    void ekle(files);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (onGonder && e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onGonder();
    }
  };

  const kaldir = (i: number) => onDosyalarChange(dosyalar.filter((_, idx) => idx !== i));

  return (
    <div
      className={cn(
        "rounded-lg border border-input bg-background transition-colors focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30",
        suruklenen && "border-primary bg-primary/5",
        invalid && "border-destructive",
        disabled && "opacity-60",
      )}
      onDragOver={(e) => {
        if (disabled || !dosyaEklenebilir || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setSuruklenen(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSuruklenen(false);
      }}
      onDrop={handleDrop}
    >
      <Textarea
        id={id}
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        className="max-h-64 min-h-16 resize-none overflow-y-auto border-0 bg-transparent shadow-none focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent"
      />

      {dosyalar.length > 0 && (
        <div className="flex flex-wrap gap-2 px-2 pb-2">
          {dosyalar.map((d, i) => (
            <BekleyenDosya key={`${d.DosyaAdi}-${i}`} dosya={d} onKaldir={() => kaldir(i)} />
          ))}
        </div>
      )}

      <div className="flex items-center gap-1 border-t border-border px-1.5 py-1">
        <EmojiSecici onSelect={emojiEkle} disabled={disabled} />
        {dosyaEklenebilir && (
          <>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || okunuyor || dosyalar.length >= MAX_GOREV_DOSYA_SAYISI}
          className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
          title="Belge ekle"
          aria-label="Belge ekle"
        >
          {okunuyor ? <Loader2 className="size-5 animate-spin" /> : <Paperclip className="size-5" />}
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = ""; // aynı dosya tekrar seçilebilsin
            void ekle(files);
          }}
        />
        <span className="hidden truncate text-xs text-muted-foreground sm:inline">
          Ekran görüntüsünü yapıştırabilir ya da dosyayı sürükleyebilirsiniz.
        </span>
          </>
        )}
        <div className="ml-auto flex items-center gap-2">{sagAksiyon}</div>
      </div>
    </div>
  );
}

/** Gönderilmeden önceki belge: resimse küçük önizleme, değilse ad + boyut. */
function BekleyenDosya({ dosya, onKaldir }: { dosya: CrmGorevYeniDosya; onKaldir: () => void }) {
  const resim = resimMi(dosya.MimeTipi);
  return (
    <div className="group relative">
      {resim ? (
        // eslint-disable-next-line @next/next/no-img-element -- yerel base64 önizleme
        <img
          src={`data:${dosya.MimeTipi};base64,${dosya.Base64}`}
          alt={dosya.DosyaAdi}
          title={dosya.DosyaAdi}
          className="size-16 rounded-md border border-border object-cover"
        />
      ) : (
        <div className="flex h-16 w-40 items-center gap-2 rounded-md border border-border bg-muted px-2">
          <FileText className="size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 text-xs">
            <p className="truncate font-medium">{dosya.DosyaAdi}</p>
            <p className="text-muted-foreground">{formatFileSize(dosya.Boyut)}</p>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={onKaldir}
        className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-foreground text-background shadow"
        aria-label={`${dosya.DosyaAdi} dosyasını kaldır`}
      >
        <X className="size-3" />
      </button>
    </div>
  );
}
