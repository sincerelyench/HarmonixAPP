/**
 * 合拍空状态：双向门槛说明 + 「符合你要求」人数 + 「你不符合对方」原因汇总。
 * spa 侧纯展示 + 消费 FastAPI `/match/empty-insight`；LLM 不参与。
 */

export type MatchEmptyInsightSource = "preferences+candidates" | "placeholder";

export type MatchEmptyGapReason = {
  dimension: string;
  summary: string;
  fromData: boolean;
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

export const MATCH_EMPTY_COPY: MatchEmptyCopy = {
  headline: "暂时没有合拍推荐",
  intro:
    "合拍只推荐双向都够匹配的人：你符合对方，对方也符合你。达不到这个门槛，就不会推。",
  whyEmptyTitle: "为什么列表是空的",
  whyEmpty: [
    "对你了解还不够透，还没法稳定判断双向合不合。",
    "有人已经符合你的理想画像或优先级，但你还不符合对方。",
  ],
  whatNextTitle: "可以怎么做",
  whatNext: [
    {
      title: "看对方反馈",
      body: "了解用户觉得你哪里不符合——付费解锁详情。",
      paid: true,
    },
    {
      title: "看绝对符合你要求的人",
      body: "只展示「符合你」的大概有谁——付费可见名单。",
      paid: true,
    },
    {
      title: "或放宽条件",
      body: "调整婚恋优先级 / 理想对象条件，让符合你的人更多。",
    },
  ],
  fitsYouTitle: "符合你要求的人",
  fitsYouPayHint: "具体是谁需付费才能看",
  gapTitle: "你不符合他们的条件（汇总）",
  gapPayHint: "详情付费后可看每人维度",
  relaxHint: "也可去完善档案与匹配偏好，让符合你的人更多。",
};

export type EmptyInsightApiPayload = {
  fits_you_count: number;
  fits_you_count_label: string;
  gap_reasons: Array<{
    dimension: string;
    summary: string;
    from_data: boolean;
  }>;
  understanding_shallow: boolean;
  source: MatchEmptyInsightSource;
  source_note: string;
  copy?: MatchEmptyCopy;
};
