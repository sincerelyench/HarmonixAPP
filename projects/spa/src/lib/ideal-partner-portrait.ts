/**
 * Ideal-partner portrait prefs (mode key stays `ideal_girlfriend`).
 * Appearance/body: real opposite-gender sample photos.
 * Personality / lifestyle / values: text example options (no images).
 * LLM may guide/explain only — never score or transition.
 */

export const HA2_IDEAL_PORTRAIT_PREFS_KEY = "spa_ideal_partner_portrait_v1"
export const SPA_IDEAL_PORTRAIT_PREFS_KEY = HA2_IDEAL_PORTRAIT_PREFS_KEY;

export type PortraitWorkMode = "compare" | "describe";

export type CompareChoice = "A" | "B" | "upload" | "skip";

export type CompareDimensionId =
  | "appearance"
  | "body"
  | "personality"
  | "lifestyle"
  | "values";

export type PhotoSampleGender = "female" | "male";

export type CompareOption = {
  id: "A" | "B";
  label: string;
  /** Concrete example / vibe line */
  hint: string;
  /** Relative path under /ideal-portrait/{gender}/{dim}/ — photo dims only */
  photoFile?: "a.jpg" | "b.jpg";
};

export type CompareDimension = {
  id: CompareDimensionId;
  title: string;
  prompt: string;
  /** photo = real opposite-gender samples; text = concrete written examples */
  kind: "photo" | "text";
  options: [CompareOption, CompareOption];
  /** Allow uploading a photo as preference anchor (photo dims) */
  allowUpload?: boolean;
};

export type DimensionPick = {
  choice: CompareChoice;
  label: string;
  uploadDataUrl?: string;
  pickedAt: number;
};

export type IdealPartnerPortraitPrefs = {
  workMode: PortraitWorkMode;
  picks: Partial<Record<CompareDimensionId, DimensionPick>>;
  freeText: string;
  preferenceTags: string[];
  updatedAt: number;
};

export const COMPARE_DIMENSIONS: CompareDimension[] = [
  {
    id: "appearance",
    title: "长相气质",
    prompt: "哪张更接近你心里喜欢的长相气质？",
    kind: "photo",
    allowUpload: true,
    options: [
      {
        id: "A",
        label: "柔和清透",
        hint: "例如：笑起来眼睛弯、妆感淡、看着好亲近",
        photoFile: "a.jpg",
      },
      {
        id: "B",
        label: "利落有型",
        hint: "例如：五官轮廓清楚、精神、第一眼有记忆点",
        photoFile: "b.jpg",
      },
    ],
  },
  {
    id: "body",
    title: "身材风格",
    prompt: "哪张体态感觉更适合你？",
    kind: "photo",
    allowUpload: true,
    options: [
      {
        id: "A",
        label: "轻盈修长",
        hint: "例如：线条偏长、穿衣显高、走姿轻",
        photoFile: "a.jpg",
      },
      {
        id: "B",
        label: "结实匀称",
        hint: "例如：肩背有形、健康结实、站姿稳",
        photoFile: "b.jpg",
      },
    ],
  },
  {
    id: "personality",
    title: "性格节奏",
    prompt: "相处时你更想靠近哪一种？（文字举例，无图）",
    kind: "text",
    options: [
      {
        id: "A",
        label: "温柔细腻",
        hint: "例如：你加班晚归他/她先问吃了没；吵架先降温再讲道理；会记得你随口提过的小事",
      },
      {
        id: "B",
        label: "爽朗直接",
        hint: "例如：约会时间说清楚不绕弯；有想法当面讲；推进事快，少猜来猜去",
      },
    ],
  },
  {
    id: "lifestyle",
    title: "生活步调",
    prompt: "日常更合拍的是？（文字举例，无图）",
    kind: "text",
    options: [
      {
        id: "A",
        label: "安静慢节奏",
        hint: "例如：周末宁可在家做饭看电影；喜欢散步咖啡馆；社交少但深",
      },
      {
        id: "B",
        label: "外向有计划",
        hint: "例如：爱约朋友出门；旅行会列清单；日程排得满但告诉你下一步",
      },
    ],
  },
  {
    id: "values",
    title: "价值观侧重",
    prompt: "长期更看重哪一边？（文字举例，无图）",
    kind: "text",
    options: [
      {
        id: "A",
        label: "稳定与责任",
        hint: "例如：重视工作稳定与家庭边界；承诺说过就尽量做到；重大决定会一起商量",
      },
      {
        id: "B",
        label: "成长与探索",
        hint: "例如：愿意换城市/换赛道试试；鼓励彼此学习新技能；关系里留探索空间",
      },
    ],
  },
];

/** Viewer gender → opposite sample photo set. */
export function resolveSamplePhotoGender(
  viewerGender: string | null | undefined,
): PhotoSampleGender {
  const g = (viewerGender ?? "").trim().toLowerCase();
  if (g === "male" || g === "m" || g === "man" || g === "男") return "female";
  if (g === "female" || g === "f" || g === "woman" || g === "女") return "male";
  // Unknown: default female samples (stub); still real photos, not color blocks.
  return "female";
}

/**
 * Public URL for a sample photo. `withBase` maps /ha2 or /spa base path.
 * Files live in `public/ideal-portrait/{gender}/{appearance|body}/{a|b}.jpg`.
 */
export function idealPortraitPhotoSrc(
  viewerGender: string | null | undefined,
  dimensionId: "appearance" | "body",
  optionId: "A" | "B",
  withBase: (path: string) => string = (p) => p,
): string {
  const sampleGender = resolveSamplePhotoGender(viewerGender);
  const file = optionId === "A" ? "a.jpg" : "b.jpg";
  return withBase(`/ideal-portrait/${sampleGender}/${dimensionId}/${file}`);
}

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
    raw === "lifestyle" ||
    raw === "values"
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
  const values = [prefs.picks.lifestyle?.label, prefs.picks.values?.label]
    .filter(Boolean)
    .join("、");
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

export function buildIdealPortraitGuideSystemPrompt(opts: {
  prefs: IdealPartnerPortraitPrefs;
  gender?: string | null;
}): string {
  const tags = opts.prefs.preferenceTags.slice(0, 10).join("、") || "（暂无）";
  const free = opts.prefs.freeText.trim() || "（暂无）";
  const sample = resolveSamplePhotoGender(opts.gender);
  return `你是「合拍AI」的「理想对象（画像）」助手——personal 社交 agent，帮用户把「想找怎样的人」说清楚。
这是找人/偏好刻画场景，不要扮演婚恋咨询师，也不要扮演虚拟恋人陪聊。

两种工作方式：
1) 对比选择：长相/身材用真实异性样本照片（当前样本性别侧：${sample}）；性格/生活步调/价值观用文字举例选项。也可上传喜好照片作锚点。
2) 主动文字描述：用户用语言描述；说不清时引导回对比。

已积累偏好标签：${tags}
用户文字描述：${free}

规则：
1. 只做引导与解释；不要对合拍候选人打分/排名。
2. 不要改 pending → mutual → heartbeat → closed，不要承诺匹配结果。
3. 回复简洁，每次不超过 4 句；每次最多问 1 个问题。
4. 用户觉得难描述时，建议先做长相/身材照片对比，或性格文字举例。`;
}

export const IDEAL_PORTRAIT_OPENING =
  "我们来慢慢画清你心里的「理想对象」画像。长相和身材我会用真实照片让你对比选；性格、生活步调、价值观用具体文字例子选。也可以自己上传喜欢的人作参考，或直接打字描述。想先对比照片，还是先看文字举例？";
