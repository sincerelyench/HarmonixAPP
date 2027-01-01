"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/** Shared back control after bottom tabs were removed — returns to Grok bot list. */
export function BackToHome({
  label = "助手",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <Link
      href="/ai"
      className={`inline-flex items-center gap-0.5 text-sm text-[#B5A8F7] hover:text-[#F5F7FF] ${className}`}
      aria-label={`返回${label}`}
    >
      <ChevronLeft className="h-5 w-5" aria-hidden />
      <span>{label}</span>
    </Link>
  );
}
