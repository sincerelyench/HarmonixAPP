"use client";

import { useEffect, useState, type CSSProperties } from "react";

export type VisualViewportLock = {
  /** Layout fallback until measured. */
  height: number | null;
  /** Visual viewport width — prefer over `100%` so keyboard / pinch cannot clip the right edge. */
  width: number | null;
  offsetTop: number;
  offsetLeft: number;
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
    width: null,
    offsetTop: 0,
    offsetLeft: 0,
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
        width: window.innerWidth,
        offsetTop: 0,
        offsetLeft: 0,
        keyboardInset: 0,
        ...insets,
      });
      return;
    }

    const update = () => {
      // Focus/IME can scroll the document; reset so the fixed shell does not flash.
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      const keyboardInset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      setFrame({
        height: vv.height,
        width: vv.width,
        offsetTop: vv.offsetTop,
        offsetLeft: vv.offsetLeft,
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
  if (frame.height == null || frame.width == null) {
    return {
      height: "100dvh",
      maxHeight: "100dvh",
      width: "100%",
      maxWidth: "100%",
      overflow: "hidden",
      boxSizing: "border-box",
    };
  }
  return {
    position: "fixed",
    top: frame.offsetTop,
    left: frame.offsetLeft,
    width: `${frame.width}px`,
    maxWidth: `${frame.width}px`,
    height: `${frame.height}px`,
    maxHeight: `${frame.height}px`,
    overflow: "hidden",
    boxSizing: "border-box",
  };
}
