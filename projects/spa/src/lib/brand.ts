/** 合拍 AI — your personal social agent (domain-general, not dating-only). */
export const BRAND_NAME = "合拍 AI";
export const BRAND_TAGLINE = "你的 personal 社交 agent";
export const BRAND_SUPPORT =
  "日记优先加深理解，再按需求找人——兴趣、搭子、招聘、生意、共事等。";

export const DEMO_USERS = [
  { id: 101, name: "苏菲亚" },
  { id: 102, name: "詹姆斯" },
  { id: 103, name: "艾米丽" },
  { id: 104, name: "凯文" },
  { id: 105, name: "莉莉" },
] as const;

export type DemoUserId = (typeof DEMO_USERS)[number]["id"];
