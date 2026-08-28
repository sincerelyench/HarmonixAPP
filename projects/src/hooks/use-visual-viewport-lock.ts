"use client";

import { useEffect, useState, type CSSProperties } from "react";

export type VisualViewportLock = {
  /** Layout fallback until measured. */
  height: number | null;
  offsetTop: number;
  /** Pixels the software keyboard (or browser chrome) has inset the visual viewport. */
  keyboardInset: number;
  safeTop: number;
  safeBottom: number;
};

function readCssEnvPx(name: string): number {
  if (typeof document === "undefined") return 0;
  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;visibility:hidden;padding-top:env(${name}, 0px)`;
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return px;
}

function readSafeInsets(): { safeTop: number; safeBottom: number } {
  const envTop = readCssEnvPx("safe-area-inset-top");
  const envBottom = readCssEnvPx("safe-area-inset-bottom");
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const isIOS = /iP(hone|ad|od)/.test(ua);
  const looksNotched = isIOS && typeof window !== "undefined" && window.screen.height >= 812;
  return {
    safeTop: Math.max(envTop, looksNotched && envTop === 0 ? 47 : 0),
    safeBottom: Math.max(envBottom, looksNotched && envBottom === 0 ? 34 : 0),
  };
}

/**
 * Bind a full-screen chat shell to `visualViewport` so iOS Safari / WeChat
 * keyboard resizes the flex column instead of covering the composer.
 */
export function useVisualViewportLock(): VisualViewportLock {
  const [frame, setFrame] = useState<VisualViewportLock>({
    height: null,
    offsetTop: 0,
    keyboardInset: 0,
    safeTop: 0,
    safeBottom: 0,
  });

  useEffect(() => {
    const insets = readSafeInsets();
    const vv = window.visualViewport;
    if (!vv) {
      setFrame({
        height: window.innerHeight,
        offsetTop: 0,
        keyboardInset: 0,
        ...insets,
      });
      return;
    }

    const update = () => {
      const keyboardInset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setFrame({
        height: vv.height,
        offsetTop: vv.offsetTop,
        keyboardInset,
        ...readSafeInsets(),
      });
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("orientationchange", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return frame;
}

export function visualViewportShellStyle(
  frame: VisualViewportLock,
): CSSProperties {
  if (frame.height == null) {
    return { height: "100dvh", maxHeight: "100dvh" };
  }
  return {
    position: "fixed",
    top: frame.offsetTop,
    left: 0,
    right: 0,
    width: "100%",
    height: `${frame.height}px`,
    maxHeight: `${frame.height}px`,
  };
}
