"use client";

import { useEffect, useId, useRef } from "react";

export type OrbitMode = "idle" | "meet";

export type OrbitProgress = {
  /** Seconds since animation start */
  t: number;
  /** 0–1 meet blend (0 when idle) */
  s: number;
  /** Ready for primary CTA on meet mode */
  ready: boolean;
  /** Primary reveal line (may be zh early, en at end — matches demo) */
  titleEn: string;
  /** Secondary line under the title */
  titleZh: string;
};

type Props = {
  mode?: OrbitMode;
  className?: string;
  caption?: boolean;
  onProgress?: (p: OrbitProgress) => void;
};

function personPaths() {
  return (
    <>
      <circle cy="-38" r="19" stroke="none" />
      <path
        d="M-21 12 Q-25-12-12-16 Q0-23 12-16 Q25-12 21 12 Q0 27-21 12"
        stroke="none"
      />
      <path
        className="armL"
        d="M-14-8 Q-28 1-30 12"
        fill="none"
        strokeWidth="10"
      />
      <path
        className="armR"
        d="M14-8 Q28 1 30 12"
        fill="none"
        strokeWidth="10"
      />
    </>
  );
}

function titlesFor(
  t: number,
  full: boolean,
): Pick<OrbitProgress, "titleEn" | "titleZh" | "ready"> {
  if (!full) {
    return {
      titleEn: "Meet fewer. Meet better.",
      titleZh: "见更少，更对的人。",
      ready: false,
    };
  }
  if (t >= 5.5) {
    return {
      titleEn: "Two lives. One orbit.",
      titleZh: "你们的轨道相遇了。",
      ready: true,
    };
  }
  if (t >= 3) {
    return {
      titleEn: "慢慢靠近，保持独立。",
      titleZh: "两个独立的人，正在慢慢靠近。",
      ready: false,
    };
  }
  return {
    titleEn: "每个人，都有自己的轨道。",
    titleZh: "两个独立的人，正在慢慢靠近。",
    ready: false,
  };
}

/**
 * Port of someone-orbit-demo two-figure orbit / meet animation.
 * idle = soft looping orbits; meet = orbits converge + handshake arms.
 */
export function OrbitMeetScene({
  mode = "idle",
  className = "",
  caption = false,
  onProgress,
}: Props) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    const orbitA = svg.querySelector<SVGPathElement>(`#orbitA-${uid}`);
    const orbitB = svg.querySelector<SVGPathElement>(`#orbitB-${uid}`);
    const pA = svg.querySelector<SVGGElement>(`#pA-${uid}`);
    const pB = svg.querySelector<SVGGElement>(`#pB-${uid}`);
    const armR = svg.querySelector<SVGPathElement>(`#pA-${uid} .armR`);
    const armL = svg.querySelector<SVGPathElement>(`#pB-${uid} .armL`);
    if (!orbitA || !orbitB || !pA || !pB || !armR || !armL) return;

    let raf = 0;
    const start = performance.now();
    const full = mode === "meet";
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const frame = (now: number) => {
      const t = reduced && full ? 6.5 : (now - start) / 1000;
      let s = full ? Math.max(0, Math.min(1, (t - 1.5) / 3)) : 0;
      s = s * s * (3 - 2 * s);
      const cx1 = 220 + 80 * s;
      const cx2 = 380 - 80 * s;
      const rx = 155 + 55 * s;
      const ry = 80;
      orbitA.setAttribute(
        "d",
        `M${cx1 - rx} 220a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`,
      );
      orbitB.setAttribute(
        "d",
        `M${cx2 - rx} 220a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`,
      );
      const angle = t * 0.5;
      let xa = cx1 + rx * Math.cos(angle);
      let ya = 220 + ry * Math.sin(angle);
      let xb = cx2 + rx * Math.cos(angle + 2.8 * (1 - s));
      let yb = 220 + ry * Math.sin(angle + 2.8 * (1 - s));
      const mid = (xa + xb) / 2;
      xa = xa * (1 - s) + (mid - 25) * s;
      xb = xb * (1 - s) + (mid + 25) * s;
      pA.setAttribute("transform", `translate(${xa},${ya - 13}) scale(.64)`);
      pB.setAttribute("transform", `translate(${xb},${yb - 13}) scale(.64)`);
      armR.setAttribute(
        "d",
        `M14-8 Q28 ${1 - 10 * s} ${30 + 9 * s} ${12 - 12 * s}`,
      );
      armL.setAttribute(
        "d",
        `M-14-8 Q-28 ${1 - 10 * s} ${-30 - 9 * s} ${12 - 12 * s}`,
      );

      const titles = titlesFor(t, full);
      onProgressRef.current?.({ t, s, ...titles });

      if (!reduced) raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mode, uid]);

  const glowId = `glow-${uid}`;

  return (
    <div
      className={`orbit-scene relative grid place-items-center ${className}`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 600 390"
        className="h-auto w-full max-w-[600px] overflow-visible"
        aria-label="两个独立的人与逐渐相遇的轨道"
      >
        <defs>
          <radialGradient id={glowId}>
            <stop stopColor="#b5a4f8" stopOpacity=".13" />
            <stop offset="1" stopColor="#080b16" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="300" cy="210" rx="270" ry="175" fill={`url(#${glowId})`} />
        <path
          id={`orbitA-${uid}`}
          className="orbit-path"
          fill="none"
          stroke="#b5a4f850"
          strokeWidth="1"
        />
        <path
          id={`orbitB-${uid}`}
          className="orbit-path"
          fill="none"
          stroke="#8cbfff"
          strokeWidth="1"
          opacity="0.55"
        />
        <g
          id={`pA-${uid}`}
          fill="#b5a4f8"
          stroke="#b5a4f8"
          strokeLinecap="round"
        >
          {personPaths()}
        </g>
        <g
          id={`pB-${uid}`}
          fill="#8cbfff"
          stroke="#8cbfff"
          strokeLinecap="round"
        >
          {personPaths()}
        </g>
        <circle cx="460" cy="70" r="3" fill="#dfc5ff" />
        <path
          d="M110 100v12m-6-6h12"
          stroke="#8cbfff"
          fill="none"
          strokeWidth="1.5"
        />
      </svg>
      {caption ? (
        <span className="pointer-events-none absolute bottom-2.5 text-[13px] tracking-[3px] text-[#a5adc2] max-md:hidden">
          TWO LIVES. ONE ORBIT.
        </span>
      ) : null}
    </div>
  );
}
