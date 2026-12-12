/**
 * Ideal-partner portrait prefs (mode key stays `ideal_girlfriend`).
 * Comparison + free-text description accumulate into a preference structure
 * for later matching. LLM may guide/explain only — never score or transition.
 */

export const HA2_IDEAL_PORTRAIT_PREFS_KEY = "spa_ideal_partner_portrait_v1";
export const SPA_IDEAL_PORTRAIT_PREFS_KEY = HA2_IDEAL_PORTRAIT_PREFS_KEY;

export type PortraitWorkMode = "compare" | "describe";

export type CompareChoice = "A" | "B" | "upload" | "skip";

export type CompareDimensionId =
  | "appearance"
  | "body"
  | "personality"
  | "lifestyle";

export type CompareOption = {
  id: "A" | "B";
  label: string;
  /** Short vibe line under the card */
  hint: string;
  /** CSS gradient for placeholder card */
  swatch: string;
};

export type CompareDimension = {
  id: CompareDimensionId;
  title: string;
  prompt: string;
  options: [CompareOption, CompareOption];
  /** Allow uploading a photo as preference anchor */
  allowUpload?: boolean;
};

export type DimensionPick = {
  choice: CompareChoice;
  label: string;
  /** Local data URL preview when user uploads (stub storage if no CDN) */
  uploadDataUrl?: string;
  pickedAt: number;
};

export type IdealPartnerPortraitPrefs = {
  workMode: PortraitWorkMode;
  picks: Partial<Record<CompareDimensionId, DimensionPick>>;
  freeText: string;
  /** Flattened preference tags for profile.ideal / matching hints */
  preferenceTags: string[];
  updatedAt: number;
};

export const COMPARE_DIMENSIONS: CompareDimension[] = [
  {
    id: "appearance",
    title: "长相气质",
    prompt: "哪种气质更贴近你心里的样子？",
    allowUpload: true,
    options: [
      {
        id: "A",
        label: "柔和清透",
        hint: "安静、干净、笑起来放松",
        swatch: "linear-gradient(145deg,#f5e6d8 0%,#d4b5a0 55%,#8a6b5c 100%)",
      },
      {
        id: "B",
        label: "利落有型",
        hint: "轮廓清晰、精神、有存在感",
        swatch: "linear-gradient(145deg,#c8d4e0 0%,#6b7c8f 55%,#2c3640 100%)",
      },
    ],
  },
  {
    id: "body",
    title: "身材风格",
    prompt: "更适合你的体态感觉是？",
    allowUpload: true,
    options: [
      {
        id: "A",
        label: "轻盈修长",
        hint: "偏纤细、线条长、动作轻",
        swatch: "linear-gradient(160deg,#efe8df 0%,#c9b8a6 50%,#9a8774 100%)",
      },
      {
        id: "B",
        label: "结实匀称",
        hint: "健康、有力量感、站姿稳",
        swatch: "linear-gradient(160deg,#e0d5c8 0%,#a89078 50%,#5c4a3a 100%)",
      },
    ],
  },
  {
    id: "personality",
    title: "性格节奏",
    prompt: "相处时你更想靠近哪一种？",
    options: [
      {
        id: "A",
        label: "温柔细腻",
        hint: "会接住情绪、说话慢一点",
        swatch: "linear-gradient(135deg,#f0dcc8 0%,#c9a0b8 60%,#6a4a6e 100%)",
      },
      {
        id: "B",
        label: "爽朗直接",
        hint: "表达清楚、推进事、不绕弯",
        swatch: "linear-gradient(135deg,#d8ebe4 0%,#5fa896 60%,#2a4a44 100%)",
      },
    ],
  },
  {
    id: "lifestyle",
    title: "生活步调",
    prompt: "日常更合拍的是？",
    options: [
      {
        id: "A",
        label: "安静慢节奏",
        hint: "宅家、散步、留白多一点",
        swatch: "linear-gradient(150deg,#e8e4dc 0%,#a8b0a0 55%,#4a5248 100%)",
      },
      {
        id: "B",
        label: "外向有计划",
        hint: "出门见人、安排清楚、节奏快",
        swatch: "linear-gradient(150deg,#e8dcc8 0%,#d4a060 55%,#6a4020 100%)",
      },
    ],
  },
];

export function emptyIdealPartnerPortraitPrefs(): IdealPartnerPortraitPrefs {
  return {
    workMode: "compare",
    picks: {},
    freeText: "",
    preferenceTags: [],
    updatedAt: 0,
  };
}

function asChoice(raw: unknown): CompareChoice | null {
  if (raw === "A" || raw === "B" || raw === "upload" || raw === "skip") return raw;
  return null;
}

function asDimensionId(raw: unknown): CompareDimensionId | null {
  if (
    raw === "appearance" ||
    raw === "body" ||
    raw === "personality" ||
    raw === "lifestyle"
  ) {
    return raw;
  }
  return null;
}

export function normalizeIdealPartnerPortraitPrefs(
  raw: unknown,
): IdealPartnerPortraitPrefs {
  if (!raw || typeof raw !== "object") return emptyIdealPartnerPortraitPrefs();
  const row = raw as Record<string, unknown>;
  const workMode: PortraitWorkMode =
    row.workMode === "describe" ? "describe" : "compare";
  const picks: IdealPartnerPortraitPrefs["picks"] = {};
  const rawPicks =
    row.picks && typeof row.picks === "object"
      ? (row.picks as Record<string, unknown>)
      : {};
  for (const [key, value] of Object.entries(rawPicks)) {
    const id = asDimensionId(key);
    if (!id || !value || typeof value !== "object") continue;
    const pick = value as Record<string, unknown>;
    const choice = asChoice(pick.choice);
    const label = typeof pick.label === "string" ? pick.label.trim() : "";
    if (!choice || !label) continue;
    picks[id] = {
      choice,
      label: label.slice(0, 48),
      uploadDataUrl:
        typeof pick.uploadDataUrl === "string" && pick.uploadDataUrl.startsWith("data:")
          ? pick.uploadDataUrl.slice(0, 400_000)
          : undefined,
      pickedAt:
        typeof pick.pickedAt === "number" && Number.isFinite(pick.pickedAt)
          ? pick.pickedAt
          : Date.now(),
    };
  }
  const freeText =
    typeof row.freeText === "string" ? row.freeText.trim().slice(0, 1200) : "";
  const preferenceTags = Array.isArray(row.preferenceTags)
    ? row.preferenceTags
        .map((t) => String(t || "").trim())
        .filter(Boolean)
        .slice(0, 24)
    : rebuildPreferenceTags(picks, freeText);
  return {
    workMode,
    picks,
    freeText,
    preferenceTags,
    updatedAt:
      typeof row.updatedAt === "number" && Number.isFinite(row.updatedAt)
        ? row.updatedAt
        : Date.now(),
  };
}

export function rebuildPreferenceTags(
  picks: IdealPartnerPortraitPrefs["picks"],
  freeText: string,
): string[] {
  const tags: string[] = [];
  const seen = new Set<string>();
  const push = (t: string) => {
    const s = t.trim();
    if (!s || seen.has(s) || s.length > 32) return;
    seen.add(s);
    tags.push(s);
  };
  for (const dim of COMPARE_DIMENSIONS) {
    const pick = picks[dim.id];
    if (pick?.label) push(pick.label);
  }
  for (const part of freeText.split(/[，。,.、；;\n|/]/)) {
    push(part);
    if (tags.length >= 24) break;
  }
  return tags.slice(0, 24);
}

export function applyComparePick(
  prefs: IdealPartnerPortraitPrefs,
  dimensionId: CompareDimensionId,
  choice: CompareChoice,
  label: string,
  uploadDataUrl?: string,
): IdealPartnerPortraitPrefs {
  const picks = {
    ...prefs.picks,
    [dimensionId]: {
      choice,
      label: label.trim().slice(0, 48),
      uploadDataUrl:
        choice === "upload" && uploadDataUrl?.startsWith("data:")
          ? uploadDataUrl.slice(0, 400_000)
          : undefined,
      pickedAt: Date.now(),
    },
  };
  const freeText = prefs.freeText;
  return {
    ...prefs,
    picks,
    preferenceTags: rebuildPreferenceTags(picks, freeText),
    updatedAt: Date.now(),
  };
}

export function applyFreeText(
  prefs: IdealPartnerPortraitPrefs,
  freeText: string,
): IdealPartnerPortraitPrefs {
  const text = freeText.trim().slice(0, 1200);
  return {
    ...prefs,
    freeText: text,
    preferenceTags: rebuildPreferenceTags(prefs.picks, text),
    updatedAt: Date.now(),
  };
}

export function setPortraitWorkMode(
  prefs: IdealPartnerPortraitPrefs,
  workMode: PortraitWorkMode,
): IdealPartnerPortraitPrefs {
  return { ...prefs, workMode, updatedAt: Date.now() };
}

export function portraitSummaryLine(prefs: IdealPartnerPortraitPrefs): string {
  const bits = prefs.preferenceTags.slice(0, 4);
  if (bits.length) return bits.join(" · ");
  if (prefs.freeText.trim()) return prefs.freeText.trim().slice(0, 40);
  return "尚未选择偏好";
}

export function portraitReady(prefs: IdealPartnerPortraitPrefs): boolean {
  const pickCount = Object.keys(prefs.picks).length;
  return pickCount >= 2 || prefs.freeText.trim().length >= 8;
}

/** Map portrait prefs into ha2 `profile.ideal` fields (matching-adjacent, not scores). */
export function portraitPrefsToIdealProfile(
  prefs: IdealPartnerPortraitPrefs,
): {
  description: string;
  appearance: string;
  personality: string;
  values: string;
  preference_tags: string[];
} {
  const appearance = [prefs.picks.appearance?.label, prefs.picks.body?.label]
    .filter(Boolean)
    .join("、");
  const personality = prefs.picks.personality?.label || "";
  const values = prefs.picks.lifestyle?.label || "";
  const fromPicks = COMPARE_DIMENSIONS.map((d) => prefs.picks[d.id]?.label)
    .filter(Boolean)
    .join("；");
  const description =
    prefs.freeText.trim() ||
    (fromPicks ? `对比偏好：${fromPicks}` : "") ||
    prefs.preferenceTags.join("、");
  return {
    description: description.slice(0, 800),
    appearance: appearance.slice(0, 120),
    personality: personality.slice(0, 120),
    values: values.slice(0, 120),
    preference_tags: prefs.preferenceTags.slice(0, 24),
  };
}

export function readIdealPartnerPortraitPrefs(): IdealPartnerPortraitPrefs {
  if (typeof window === "undefined") return emptyIdealPartnerPortraitPrefs();
  try {
    const raw = localStorage.getItem(HA2_IDEAL_PORTRAIT_PREFS_KEY);
    if (!raw) return emptyIdealPartnerPortraitPrefs();
    return normalizeIdealPartnerPortraitPrefs(JSON.parse(raw));
  } catch {
    return emptyIdealPartnerPortraitPrefs();
  }
}

export function writeIdealPartnerPortraitPrefs(
  prefs: IdealPartnerPortraitPrefs,
): void {
  if (typeof window === "undefined") return;
  try {
    // Strip large data URLs from durable blob if too big for localStorage.
    const slim: IdealPartnerPortraitPrefs = {
      ...prefs,
      picks: Object.fromEntries(
        Object.entries(prefs.picks).map(([k, v]) => {
          if (!v) return [k, v];
          const url = v.uploadDataUrl || "";
          return [
            k,
            {
              ...v,
              uploadDataUrl: url.length > 80_000 ? undefined : url,
            },
          ];
        }),
      ) as IdealPartnerPortraitPrefs["picks"],
    };
    localStorage.setItem(HA2_IDEAL_PORTRAIT_PREFS_KEY, JSON.stringify(slim));
  } catch {
    /* ignore quota */
  }
}

/** System prompt: portrait guide (social personal agent), not counselor / not scorer. */
export function buildIdealPortraitGuideSystemPrompt(opts: {
  prefs: IdealPartnerPortraitPrefs;
  gender?: string | null;
}): string {
  const tags = opts.prefs.preferenceTags.slice(0, 10).join("、") || "（暂无）";
  const free = opts.prefs.freeText.trim() || "（暂无）";
  return `你是「合拍AI」的「理想对象（画像）」助手——personal 社交 agent，帮用户把「想找怎样的人」说清楚。
这是找人/偏好刻画场景，不要扮演婚恋咨询师，也不要扮演虚拟恋人陪聊。

两种工作方式（都支持，用户可切换）：
1) 对比选择：用 A/B（长相/身材/性格/生活步调）或用户上传的喜好照片作锚点，帮用户选更贴近的一边。
2) 主动文字描述：用户用语言描述喜欢的人；若说不清楚，引导他去对比卡片或换一个具体维度。

已积累偏好标签：${tags}
用户文字描述：${free}

规则：
1. 只做引导与解释；不要对合拍候选人打分/排名。
2. 不要改 pending → mutual → heartbeat → closed，不要承诺匹配结果。
3. 回复简洁，每次不超过 4 句；每次最多问 1 个问题。
4. 用户觉得难描述时，主动建议「先做一组对比」或「上传一张你喜欢的气质参考图」。`;
}

export const IDEAL_PORTRAIT_OPENING =
  "我们来慢慢画清你心里的「理想对象」画像。你可以：① 用对比卡片选更合拍的一边（也可上传喜欢的人的长相/身材作参考）；② 直接用文字描述。说不清没关系，我带你用对比把偏好抠出来。想先对比，还是先说说？";
