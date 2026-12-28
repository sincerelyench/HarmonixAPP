"use client";

import { useEffect, useState, type CSSProperties } from "react";

export type VisualViewportLock = {
  height: number | null;
  width: number | null;
  offsetTop: number;
  offsetLeft: number;
  keyboardInset: number;
};

/**
 * Bind a full-screen chat shell to `visualViewport` so mobile keyboard
 * resizes the flex column instead of covering / clipping the composer.
 */
export function useVisualViewportLock(): VisualViewportLock {
  const [frame, setFrame] = useState<VisualViewportLock>({
    height: null,
    width: null,
    offsetTop: 0,
    offsetLeft: 0,
    keyboardInset: 0,
  });

  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      if (window.scrollX !== 0 || window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
      if (vv) {
        const keyboardInset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
        setFrame({
          height: vv.height,
          width: vv.width,
          offsetTop: vv.offsetTop,
          offsetLeft: vv.offsetLeft,
          keyboardInset,
        });
      } else {
        setFrame({
          height: window.innerHeight,
          width: window.innerWidth,
          offsetTop: 0,
          offsetLeft: 0,
          keyboardInset: 0,
        });
      }
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);

  return frame;
}

export function visualViewportShellStyle(viewport: VisualViewportLock): CSSProperties {
  if (viewport.height == null || viewport.width == null) {
    return {
      position: "fixed",
      top: 0,
      left: 0,
      width: "100%",
      maxWidth: "100%",
      height: "100dvh",
      overflow: "hidden",
      display: "flex",
      flexDirection: "column",
      boxSizing: "border-box",
    };
  }
  return {
    position: "fixed",
    top: viewport.offsetTop,
    left: viewport.offsetLeft,
    width: `${viewport.width}px`,
    maxWidth: `${viewport.width}px`,
    height: `${viewport.height}px`,
    maxHeight: `${viewport.height}px`,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
  };
}
