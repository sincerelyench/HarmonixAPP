/**
 * User-facing Chinese labels for backend keys / enum values (chips, badges, tags).
 * Mirrors iOS `DisplayLabels` in TraitHelpers.swift — display only; do not change API keys.
 */

const TRAIT_KEY_LABELS: Record<string, string> = {
  attachment: "依恋风格",
  attachment_style: "依恋风格",
  extroversion: "性格倾向",
  openness: "开放程度",
  communication: "沟通风格",
  communication_style: "沟通风格",
  values: "价值观",
  value_alignment: "价值观契合",
  marriage_priority: "婚恋优先级",
  love_language: "爱的语言",
  conflict_style: "冲突处理",
  conflict_approach: "冲突处理",
  financial: "金钱观",
  lifestyle: "生活方式",
  lifestyle_fit: "生活方式契合",
  lifestyle_values: "生活方式与价值观",
  family: "家庭观",
  family_timeline: "家庭与婚姻期待",
  family_vision: "家庭愿景",
  trait_similarity: "特质相似",
  relationship_goal: "关系目标",
  relationship_goals: "关系目标",
  relationship_vision: "理想关系",
  emotional_availability: "情感投入",
  work_identity: "工作与日常",
  self_awareness: "自我认识",
  ideal_partner: "理想对象",
  partner: "理想对象",
  attraction: "双向吸引",
  completeness: "档案完整度",
  location: "偏好城市",
};

const SCORE_KEY_LABELS: Record<string, string> = {
  attachment: "依恋",
  attachment_style: "依恋风格",
  values: "价值观",
  value_alignment: "价值观",
  communication: "沟通",
  communication_style: "沟通方式",
  lifestyle: "生活方式",
  lifestyle_fit: "生活方式",
  lifestyle_values: "生活方式",
  family: "家庭观",
  family_timeline: "家庭规划",
  family_vision: "家庭愿景",
  trait_similarity: "特质相似",
  relationship_goal: "关系目标",
  relationship_goals: "关系目标",
  conflict: "冲突处理",
  conflict_approach: "冲突处理",
  conflict_style: "冲突处理",
  love_language: "爱的语言",
  extroversion: "外向度",
  marriage_priority: "婚恋优先级",
  financial: "金钱观",
  financial_attitude: "金钱观",
  openness: "开放程度",
  emotional_availability: "情感投入",
  attraction: "双向吸引",
  completeness: "档案完整度",
  location: "偏好城市",
};

const VALUE_MAPS: Record<string, Record<string, string>> = {
  attachment_style: {
    secure: "安全型依恋",
    anxious: "焦虑型依恋",
    avoidant: "回避型依恋",
    disorganized: "混乱型依恋",
  },
  communication_style: {
    direct: "直接沟通",
    indirect: "含蓄表达",
    expressive: "表达型",
    reserved: "内敛型",
  },
  love_language: {
    words: "言语肯定",
    acts: "行动支持",
    gifts: "礼物表达",
    time: "高质量陪伴",
    touch: "身体接触",
  },
  conflict_style: {
    collaborative: "协作解决",
    avoidant: "回避冲突",
    competitive: "竞争型",
    accommodating: "顺应型",
    direct: "直接表达",
    indirect: "间接表达",
    expressive: "情感外露",
    reserved: "内敛克制",
  },
  lifestyle: {
    adventurous: "探险型",
    homebody: "居家型",
    balanced: "平衡型",
    social: "社交型",
  },
};

function normalize(raw: string): string {
  return raw.trim().toLowerCase();
}

function humanizeKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) return "未知";
  if (trimmed.includes("_")) {
    return trimmed
      .split("_")
      .map((part) => TRAIT_KEY_LABELS[part] ?? part)
      .join("·");
  }
  // Unknown Latin-only keys: avoid leaking English chips
  if (/^[a-z0-9_-]+$/i.test(trimmed)) return "其他特质";
  return trimmed;
}

export function traitKeyLabel(key: string): string {
  const normalized = normalize(key);
  return TRAIT_KEY_LABELS[normalized] ?? humanizeKey(key);
}

export function traitValueLabel(raw: string, forKey?: string): string {
  const text = raw.trim();
  if (!text) return text;
  const lower = text.toLowerCase();

  if (forKey) {
    const keyLower = forKey.toLowerCase();
    const direct = VALUE_MAPS[keyLower]?.[lower];
    if (direct) return direct;
    if (keyLower.includes("attachment") && VALUE_MAPS.attachment_style[lower]) {
      return VALUE_MAPS.attachment_style[lower];
    }
    if (keyLower.includes("communication") && VALUE_MAPS.communication_style[lower]) {
      return VALUE_MAPS.communication_style[lower];
    }
    if (keyLower.includes("love_language") && VALUE_MAPS.love_language[lower]) {
      return VALUE_MAPS.love_language[lower];
    }
    if (keyLower.includes("conflict") && VALUE_MAPS.conflict_style[lower]) {
      return VALUE_MAPS.conflict_style[lower];
    }
    if (keyLower.includes("lifestyle") && VALUE_MAPS.lifestyle[lower]) {
      return VALUE_MAPS.lifestyle[lower];
    }
  }

  for (const map of Object.values(VALUE_MAPS)) {
    if (map[lower]) return map[lower];
  }
  return text;
}

export function matchStatusLabel(status: string): string {
  switch (normalize(status)) {
    case "heartbeat":
      return "心动";
    case "mutual":
      return "双向确认";
    case "pending":
      return "待确认";
    case "closed":
      return "已结束";
    case "declined":
    case "rejected":
      return "已婉拒";
    default:
      return status.trim() ? "未知状态" : "未知状态";
  }
}

export function verifyStatusLabel(status: string): string {
  switch (normalize(status)) {
    case "approved":
    case "verified":
      return "已通过";
    case "pending":
      return "审核中";
    case "rejected":
      return "未通过";
    case "missing":
    case "unverified":
    case "":
      return "未上传";
    default:
      return status;
  }
}

export function scoreKeyLabel(key: string): string {
  const normalized = normalize(key);
  return SCORE_KEY_LABELS[normalized] ?? traitKeyLabel(normalized);
}

export function ruleCheckLabel(key: string): string {
  switch (normalize(key)) {
    case "score_threshold":
    case "score_gt_0_80":
      return "匹配分达标（≥80%）";
    case "both_active":
    case "both_users_active":
      return "双方档案已激活";
    case "mutual_interested":
      return "双方已互感兴趣";
    case "stage_ready":
    case "status_allows_heartbeat":
      return "阶段允许心动";
    case "single_heartbeat_slot":
      return "当前无其他心动对象";
    default:
      return humanizeKey(key);
  }
}

export function onboardingStageLabel(stage?: string | null): string {
  switch (normalize(stage ?? "")) {
    case "traits_extracted":
      return "特质已提炼";
    case "active":
      return "档案已建立";
    case "completed":
    case "confirmed":
      return "档案已确认";
    case "init":
    case "":
      return "尚未建立档案";
    default:
      return "档案进行中";
  }
}
