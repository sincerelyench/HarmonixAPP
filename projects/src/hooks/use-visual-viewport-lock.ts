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
  /** True when the software keyboard is open, or a mobile composer is focused. */
  keyboardOpen: boolean;
  safeTop: number;
  safeBottom: number;
};

const KEYBOARD_INSET_OPEN_PX = 80;
const MOBILE_MAX_WIDTH_PX = 767;

function isComposerTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA";
}

function isMobileWidth(): boolean {
  return typeof window !== "undefined" && window.innerWidth <= MOBILE_MAX_WIDTH_PX;
}

export function isChatKeyboardOpen(
  keyboardInset: number,
  composerFocused: boolean,
): boolean {
  return keyboardInset >= KEYBOARD_INSET_OPEN_PX || (composerFocused && isMobileWidth());
}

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
    keyboardOpen: false,
    safeTop: 0,
    safeBottom: 0,
  });

  useEffect(() => {
    const vv = window.visualViewport;
    let composerFocused = isComposerTarget(document.activeElement);

    const applyFrame = (
      height: number,
      width: number,
      offsetTop: number,
      offsetLeft: number,
      keyboardInset: number,
    ) => {
      setFrame({
        height,
        width,
        offsetTop,
        offsetLeft,
        keyboardInset,
        keyboardOpen: isChatKeyboardOpen(keyboardInset, composerFocused),
        ...readSafeInsets(),
      });
    };

    if (!vv) {
      applyFrame(window.innerHeight, window.innerWidth, 0, 0, 0);
    }

    const update = () => {
      // Focus/IME can scroll the document; reset so the fixed shell does not flash.
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (!vv) {
        applyFrame(window.innerHeight, window.innerWidth, 0, 0, 0);
        return;
      }
      const keyboardInset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      applyFrame(vv.height, vv.width, vv.offsetTop, vv.offsetLeft, keyboardInset);
    };

    const onFocusIn = (event: FocusEvent) => {
      if (!isComposerTarget(event.target)) return;
      composerFocused = true;
      update();
    };
    const onFocusOut = () => {
      requestAnimationFrame(() => {
        composerFocused = isComposerTarget(document.activeElement);
        update();
      });
    };

    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("orientationchange", update);
    window.addEventListener("resize", update);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("orientationchange", update);
      window.removeEventListener("resize", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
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
