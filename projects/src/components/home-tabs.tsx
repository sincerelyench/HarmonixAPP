"use client";

import Link from "next/link";
import { Bot, Users } from "lucide-react";

const TABS = [
  { key: "bots", href: "/ai", label: "bot", Icon: Bot },
  { key: "match", href: "/match", label: "合拍", Icon: Users },
] as const;

export function HomeTabs({ active }: { active: "bots" | "match" }) {
  return (
    <nav
      aria-label="主导航"
      className="shrink-0 border-t border-white/[0.08] bg-[#080b16]/95 px-4 pt-1.5"
      style={{
        paddingBottom:
          "calc(0.4rem + var(--ha2-safe-bottom, env(safe-area-inset-bottom, 0px)))",
      }}
    >
      <ul className="mx-auto flex max-w-md items-center justify-around">
        {TABS.map(({ key, href, label, Icon }) => {
          const on = key === active;
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition ${
                  on
                    ? "text-[#B5A8F7]"
                    : "text-[#a5adc2] hover:text-[#F5F7FF]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
