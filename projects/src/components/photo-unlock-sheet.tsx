"use client";

import { Lock, X } from "lucide-react";

export type PhotoUnlockQuote = {
  priceYuan: number;
  currency?: string;
  paymentMode?: string;
  label?: string;
};

type Props = {
  open: boolean;
  nickname: string;
  quote: PhotoUnlockQuote;
  paying?: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
};

export function PhotoUnlockSheet({
  open,
  nickname,
  quote,
  paying = false,
  error,
  onClose,
  onConfirm,
}: Props) {
  if (!open) return null;
  const price = Number.isFinite(quote.priceYuan) ? quote.priceYuan.toFixed(1) : "9.9";
  const label = quote.label || "演示支付";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/55 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-3xl border-t border-white/10 bg-[--bg-deep] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-[--accent-warm]/80">{label}</p>
            <h2 className="mt-1 font-serif text-xl text-[--text-main]">申请看照片</h2>
            <p className="mt-2 text-sm leading-relaxed text-[--text-muted]">
              解锁「{nickname}」的照片仅对本账号生效；其他候选人需分别申请并付费。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={paying}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-[--text-muted] hover:bg-white/10"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[--text-muted]">费用</span>
            <span className="font-serif text-2xl text-[--accent-warm]">¥{price}</span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[--text-muted]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[--accent-warm]" />
            当前为{label}：确认后模拟支付成功并立刻解锁。非真实微信支付。
          </p>
        </div>

        {error ? (
          <p className="mb-3 text-sm text-red-300/90">{error}</p>
        ) : null}

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={paying}
            className="flex-1 rounded-xl border border-white/10 py-3 text-sm text-[--text-main] transition-all hover:bg-white/5 disabled:opacity-50"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={paying}
            className="flex-1 rounded-xl bg-gradient-to-r from-[--accent-warm] to-[--accent-warm]/80 py-3 text-sm font-medium text-[--bg-deep] transition-all hover:opacity-90 disabled:opacity-60"
          >
            {paying ? "支付中…" : `确认${label} ¥${price}`}
          </button>
        </div>
      </div>
    </div>
  );
}
