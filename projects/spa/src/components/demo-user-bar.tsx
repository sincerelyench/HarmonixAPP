"use client";

import { useEffect, useState } from "react";
import { DEMO_USERS } from "@/lib/brand";
import {
  demoLogin,
  readDemoUserId,
  readToken,
  writeDemoUserId,
  writeToken,
} from "@/lib/harmonix-api";

type Props = {
  onUserChange?: (userId: number) => void;
};

export function DemoUserBar({ onUserChange }: Props) {
  const [active, setActive] = useState<number>(101);
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActive(readDemoUserId());
  }, []);

  async function switchUser(id: number) {
    setBusy(true);
    setStatus("");
    writeDemoUserId(id);
    setActive(id);
    onUserChange?.(id);
    try {
      await demoLogin(id);
      setStatus(`已登录演示用户 ${id}`);
    } catch (err) {
      writeToken(null);
      setStatus(
        err instanceof Error
          ? `${err.message}（本地仍可写日记；连上 Harmonix 后再推荐人）`
          : "登录失败",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!readToken()) {
      void switchUser(readDemoUserId());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted-foreground)]">
      <span className="opacity-70">演示</span>
      {DEMO_USERS.map((u) => (
        <button
          key={u.id}
          type="button"
          disabled={busy}
          onClick={() => void switchUser(u.id)}
          className={`rounded-md px-2 py-1 transition ${
            active === u.id
              ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
              : "bg-white/5 hover:bg-white/10"
          }`}
        >
          {u.id}
        </button>
      ))}
      {status ? <span className="animate-fade truncate max-w-[14rem]">{status}</span> : null}
    </div>
  );
}
