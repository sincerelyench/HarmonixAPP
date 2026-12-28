"use client";

import Link from "next/link";
import { Bot, Users } from "lucide-react";

const TABS = [
  { key: "bots", href: "/", label: "bot", Icon: Bot },
  { key: "match", href: "/match", label: "合拍", Icon: Users },
] as const;

export function HomeTabs({ active }: { active: "bots" | "match" }) {
  return (
    <nav
      aria-label="主导航"
      className="shrink-0 border-t border-[var(--border)] bg-[#121826]/95 px-4 pt-1.5"
      style={{
        paddingBottom: "calc(0.4rem + env(safe-area-inset-bottom))",
      }}
    >
      <ul className="mx-auto flex max-w-lg items-center justify-around">
        {TABS.map(({ key, href, label, Icon }) => {
          const on = key === active;
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] transition ${
                  on
                    ? "text-[var(--accent)]"
                    : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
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
