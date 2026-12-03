"use client";

import { Columns3 } from "lucide-react";
import type { ColumnDef, VisibilityState } from "@tanstack/react-table";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type Props<TData> = {
  columns: ColumnDef<TData, any>[];
  value: VisibilityState;
  onChange: (value: VisibilityState) => void;
};

function getColumnId(column: ColumnDef<any, any>): string | undefined {
  if (column.id) return column.id;
  if ("accessorKey" in column && typeof column.accessorKey === "string") {
    return column.accessorKey;
  }
  return undefined;
}

type VisibilityMeta = {
  label?: string;
  /** Aynı gruptaki kolonlar menüde tek satır olarak gösterilir ve birlikte
   *  açılıp kapanır (ör. puantajdaki 31 gün kolonu → "Günler"). */
  visibilityGroup?: string;
};

type ToggleItem = { key: string; label: string; ids: string[] };

function getColumnLabel(column: ColumnDef<any, any>): string | null {
  const meta = column.meta as VisibilityMeta | undefined;
  if (meta?.label) return meta.label;
  if (typeof column.header === "string" && column.header.trim() !== "") {
    return column.header;
  }
  // Header boş/fonksiyon ve meta.label yoksa: "actions", "__select" gibi
  // araç kolonları kabul edilir, menüde gösterilmez.
  return null;
}

export function CustomColumnVisibility<TData>({
  columns,
  value,
  onChange,
}: Props<TData>) {
  const toggleItems = columns
    .filter((column) => column.enableHiding !== false)
    .reduce<ToggleItem[]>((items, column) => {
      const id = getColumnId(column);
      if (!id) return items;

      const grup = (column.meta as VisibilityMeta | undefined)?.visibilityGroup;
      if (grup) {
        const mevcut = items.find((item) => item.key === `grup:${grup}`);
        if (mevcut) mevcut.ids.push(id);
        else items.push({ key: `grup:${grup}`, label: grup, ids: [id] });
        return items;
      }

      const label = getColumnLabel(column);
      if (label) items.push({ key: id, label, ids: [id] });
      return items;
    }, []);

  const tumIdler = toggleItems.flatMap((item) => item.ids);
  const isVisible = (id: string) => value[id] !== false;

  const setVisible = (ids: string[], checked: boolean) => {
    const next: VisibilityState = { ...value };
    ids.forEach((id) => {
      next[id] = checked;
    });
    onChange(next);
  };

  const durum = (ids: string[]): boolean | "indeterminate" => {
    const gorunen = ids.filter(isVisible).length;
    if (gorunen === ids.length) return true;
    return gorunen === 0 ? false : "indeterminate";
  };

  const hepsiGorunur = tumIdler.every(isVisible);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          appearance="outline"
          className="gap-1.5"
        >
          <Columns3 className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70svh] w-56 overflow-y-auto">
        <DropdownMenuLabel>Görünür Kolonlar</DropdownMenuLabel>
        <DropdownMenuSeparator />

        <DropdownMenuCheckboxItem
          checked={hepsiGorunur}
          onCheckedChange={(checked) => setVisible(tumIdler, !!checked)}
          onSelect={(e) => e.preventDefault()}
          className="font-medium"
        >
          {hepsiGorunur ? "Seçimi Kaldır" : "Tümünü Seç"}
        </DropdownMenuCheckboxItem>

        <DropdownMenuSeparator />

        {toggleItems.map(({ key, label, ids }) => (
          <DropdownMenuCheckboxItem
            key={key}
            checked={durum(ids)}
            // Kısmen açık grup tıklanınca hepsi açılır
            onCheckedChange={() => setVisible(ids, durum(ids) !== true)}
            onSelect={(e) => e.preventDefault()}
          >
            {label}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
