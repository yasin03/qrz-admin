"use client";

import type { ReactElement, ReactNode } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type HeaderTooltipProps = {
  label: ReactNode;
  /** Tek bir eleman olmalı; Button veya Popover/DropdownMenu trigger'ı (asChild). */
  children: ReactElement;
};

/** Header'daki butonlar için ortak tooltip; içerik butonun altında açılır. */
export function HeaderTooltip({ label, children }: HeaderTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
