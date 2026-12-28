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
      className="shrink-0 border-t border-white/[0.08] bg-[#0E0B1A]/95 px-4 pt-1.5"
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
                    ? "text-[#F5C9A8]"
                    : "text-[#9C95A8] hover:text-[#E4DFD6]"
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
