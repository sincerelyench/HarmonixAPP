/**
 * 合拍空状态：双向门槛说明 + 「符合你要求」人数 + 「你不符合对方」原因汇总。
 * 确定性规则；LLM 不参与计数/排序/状态。
 */

import type { MatchPreferencesState } from "@/lib/match-inbound";
import { DEFAULT_MATCH_PREFERENCES } from "@/lib/match-inbound";

export type MatchEmptyInsightSource = "preferences+candidates" | "placeholder";

export type MatchEmptyGapReason = {
  dimension: string;
  summary: string;
  /** true = 由真实偏好/候选反推；false = 诚实占位 */
  fromData: boolean;
};

export type MatchEmptyInsight = {
  fitsYouCount: number;
  fitsYouCountLabel: string;
  gapReasons: MatchEmptyGapReason[];
  understandingShallow: boolean;
  source: MatchEmptyInsightSource;
  sourceNote: string;
};

export type MatchEmptyCopy = {
  headline: string;
  intro: string;
  whyEmptyTitle: string;
  whyEmpty: string[];
  whatNextTitle: string;
  whatNext: Array<{ title: string; body: string; paid?: boolean }>;
  fitsYouTitle: string;
  fitsYouPayHint: string;
  gapTitle: string;
  gapPayHint: string;
  relaxHint: string;
};

/** Product copy: social personal agent — not 婚恋咨询师. */
export const MATCH_EMPTY_COPY: MatchEmptyCopy = {
  headline: "暂时没有合拍推荐",
  intro: "只推荐双向都够匹配的人。没达到门槛，就不会推。",
  whyEmptyTitle: "为什么是空的",
  whyEmpty: [
    "对你了解还不够透。",
    "有人符合你，但你还不符合对方。",
  ],
  whatNextTitle: "可以怎么做",
  whatNext: [
    {
      title: "看对方反馈",
      body: "付费了解哪里不合适。",
      paid: true,
    },
    {
      title: "看符合你要求的人",
      body: "付费查看大概有谁。",
      paid: true,
    },
    {
      title: "或放宽条件",
      body: "调整优先级或理想对象条件。",
    },
  ],
  fitsYouTitle: "符合你要求的人",
  fitsYouPayHint: "付费查看具体是谁",
  gapTitle: "你不符合他们的条件",
  gapPayHint: "付费查看每人维度",
  relaxHint: "也可去匹配偏好放宽条件。",
};

export type EmptyInsightPoolPerson = {
  id: string;
  age?: number | null;
  gender?: string | null;
  location?: string | null;
  traitBlob?: string;
  /** Their match preferences / seeking band (asymmetric). */
  seeking?: {
    minAge?: number | null;
    maxAge?: number | null;
    preferredGender?: string | null;
    preferredLocations?: string[];
    dealbreakers?: string[];
    priorityTags?: string[];
  } | null;
};

function cityKey(value: string | null | undefined): string {
  return (value || "").trim().replace(/市$/, "");
}

function hasPrefsSignal(prefs: MatchPreferencesState): boolean {
  return (
    prefs.minAge != null ||
    prefs.maxAge != null ||
    prefs.preferredGender != null ||
    prefs.preferredLocations.length > 0 ||
    prefs.dealbreakers.length > 0 ||
    prefs.priorityTags.length > 0
  );
}

function passesViewerPrefs(
  person: EmptyInsightPoolPerson,
  prefs: MatchPreferencesState,
): boolean {
  if (prefs.minAge != null && (person.age == null || person.age < prefs.minAge)) {
    return false;
  }
  if (prefs.maxAge != null && (person.age == null || person.age > prefs.maxAge)) {
    return false;
  }
  if (prefs.preferredGender === "male" || prefs.preferredGender === "female") {
    if (person.gender !== prefs.preferredGender) return false;
  }
  if (prefs.preferredLocations.length > 0) {
    const loc = cityKey(person.location);
    if (!loc) return false;
    const ok = prefs.preferredLocations.some((p) => cityKey(p) === loc);
    if (!ok) return false;
  }
  if (prefs.dealbreakers.length > 0) {
    const blob = person.traitBlob || "";
    if (prefs.dealbreakers.some((tag) => tag && blob.includes(tag))) {
      return false;
    }
  }
  return true;
}

function viewerFailsSeeking(
  viewer: {
    age?: number | null;
    gender?: string | null;
    location?: string | null;
    traitBlob?: string;
  },
  seeking: NonNullable<EmptyInsightPoolPerson["seeking"]>,
): string[] {
  const gaps: string[] = [];
  if (viewer.age != null && seeking.minAge != null && viewer.age < seeking.minAge) {
    gaps.push("年龄");
  }
  if (viewer.age != null && seeking.maxAge != null && viewer.age > seeking.maxAge) {
    gaps.push("年龄");
  }
  if (seeking.preferredGender === "male" || seeking.preferredGender === "female") {
    if (viewer.gender !== seeking.preferredGender) gaps.push("性别偏好");
  }
  if (seeking.preferredLocations && seeking.preferredLocations.length > 0) {
    const loc = cityKey(viewer.location);
    const ok = seeking.preferredLocations.some((p) => cityKey(p) === loc);
    if (!ok) gaps.push("常住城市");
  }
  if (seeking.dealbreakers && seeking.dealbreakers.length > 0) {
    const blob = viewer.traitBlob || "";
    if (seeking.dealbreakers.some((tag) => tag && blob.includes(tag))) {
      gaps.push("生活方式 / 排雷项");
    }
  }
  if (seeking.priorityTags && seeking.priorityTags.length > 0) {
    const blob = viewer.traitBlob || "";
    const hits = seeking.priorityTags.filter((t) => t && blob.includes(t));
    if (hits.length === 0) gaps.push("对方看重的优先级");
  }
  return [...new Set(gaps)];
}

const PLACEHOLDER_GAPS: MatchEmptyGapReason[] = [
  {
    dimension: "了解深度",
    summary: "档案与日常信号还不够，暂无法对照对方条件（占位）。",
    fromData: false,
  },
  {
    dimension: "对方偏好",
    summary: "对方侧偏好数据暂不足；达标后可汇总你不符合的维度（占位）。",
    fromData: false,
  },
];

export function buildMatchEmptyInsight(opts: {
  pool: EmptyInsightPoolPerson[];
  prefs?: MatchPreferencesState | null;
  viewer?: {
    age?: number | null;
    gender?: string | null;
    location?: string | null;
    traitBlob?: string;
    archiveComplete?: boolean;
  } | null;
}): MatchEmptyInsight {
  const prefs = opts.prefs || DEFAULT_MATCH_PREFERENCES;
  const prefsReady = hasPrefsSignal(prefs);
  const pool = opts.pool || [];

  const fits = prefsReady ? pool.filter((p) => passesViewerPrefs(p, prefs)) : pool;

  const gapCounter = new Map<string, number>();
  let anySeeking = false;
  for (const person of fits) {
    if (!person.seeking) continue;
    anySeeking = true;
    for (const dim of viewerFailsSeeking(opts.viewer || {}, person.seeking)) {
      gapCounter.set(dim, (gapCounter.get(dim) || 0) + 1);
    }
  }

  let gapReasons: MatchEmptyGapReason[];
  let source: MatchEmptyInsightSource;
  let sourceNote: string;

  if (pool.length === 0) {
    gapReasons = PLACEHOLDER_GAPS;
    source = "placeholder";
    sourceNote = "暂无可用候选池，暂为占位。";
  } else if (anySeeking && gapCounter.size > 0) {
    gapReasons = [...gapCounter.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([dimension, n]) => ({
        dimension,
        summary: `约 ${n} 人更看重「${dimension}」，你暂未对齐。`,
        fromData: true,
      }));
    source = "preferences+candidates";
    sourceNote = prefsReady
      ? "人数按你的偏好过滤；原因由对方偏好反推。"
      : "未设偏好时按候选池计；原因由对方偏好反推。";
  } else if (prefsReady && fits.length > 0) {
    gapReasons = [
      {
        dimension: "双向门槛",
        summary: `有 ${fits.length} 人符合你的条件，但对方偏好未齐。`,
        fromData: true,
      },
      ...PLACEHOLDER_GAPS.slice(0, 1),
    ];
    source = "preferences+candidates";
    sourceNote = "人数来自偏好过滤；细节暂缺对方偏好。";
  } else {
    gapReasons = PLACEHOLDER_GAPS;
    source = "placeholder";
    sourceNote = "暂无足够偏好数据，暂为占位。";
  }

  const understandingShallow = !(opts.viewer?.archiveComplete ?? false);
  const fitsYouCount =
    source === "placeholder" && !prefsReady ? 0 : fits.length;

  return {
    fitsYouCount,
    fitsYouCountLabel:
      source === "placeholder" && fitsYouCount === 0
        ? "暂无法统计（占位）"
        : `有 ${fitsYouCount} 个`,
    gapReasons,
    understandingShallow,
    source,
    sourceNote,
  };
}

export function emptyInsightPayload(insight: MatchEmptyInsight) {
  return {
    fits_you_count: insight.fitsYouCount,
    fits_you_count_label: insight.fitsYouCountLabel,
    gap_reasons: insight.gapReasons.map((g) => ({
      dimension: g.dimension,
      summary: g.summary,
      from_data: g.fromData,
    })),
    understanding_shallow: insight.understandingShallow,
    source: insight.source,
    source_note: insight.sourceNote,
    copy: MATCH_EMPTY_COPY,
  };
}

export type EmptyInsightApiPayload = ReturnType<typeof emptyInsightPayload>;
