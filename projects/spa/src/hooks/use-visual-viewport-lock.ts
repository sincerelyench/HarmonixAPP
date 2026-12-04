"use client";

import { useEffect, useState, type CSSProperties } from "react";

export function useVisualViewportLock() {
  const [height, setHeight] = useState<number | null>(null);
  const [offsetTop, setOffsetTop] = useState(0);

  useEffect(() => {
    const vv = window.visualViewport;
    const update = () => {
      if (vv) {
        setHeight(vv.height);
        setOffsetTop(vv.offsetTop);
      } else {
        setHeight(window.innerHeight);
        setOffsetTop(0);
      }
    };
    update();
    vv?.addEventListener("resize", update);
    vv?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vv?.removeEventListener("resize", update);
      vv?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return { height, offsetTop };
}

export function visualViewportShellStyle(viewport: {
  height: number | null;
  offsetTop: number;
}): CSSProperties {
  return {
    position: "fixed",
    top: viewport.offsetTop,
    left: 0,
    right: 0,
    height: viewport.height ?? "100dvh",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  };
}
