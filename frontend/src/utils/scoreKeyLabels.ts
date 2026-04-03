// scoreKeyLabels.ts — Chinese display labels for score_breakdown trait keys

const SCORE_KEY_LABELS: Record<string, string> = {
  attachment_style: "依恋风格",
  communication_style: "沟通方式",
  lifestyle_values: "生活方式",
  family_timeline: "家庭规划",
  conflict_approach: "冲突处理",
  openness: "开放程度",
  emotional_availability: "情感投入",
  relationship_goals: "关系目标",
};

/** Returns a Chinese display label for a score breakdown key.
 *  Falls back to the raw key if no mapping is found. */
export function scoreKeyLabel(key: string): string {
  return SCORE_KEY_LABELS[key] ?? key;
}
