/** 合拍 AI — Always-on personal social agent (domain-general, not dating-counselor). */
export const BRAND_NAME = "合拍 AI";
export const BRAND_TAGLINE = "你的 Always-on personal 社交 agent";
export const BRAND_SUPPORT =
  "委托离开后常驻、随时 Steering；日记与知识材料（偏好/情景经验/Skills）只影响方案、不产生授权。再按需求找人——兴趣、搭子、招聘、生意、共事等。";

/** Gender aligns with backend seed_demo (101/103/105 female, 102/104 male). */
export const DEMO_USERS = [
  { id: 101, name: "苏菲亚", gender: "female" as const },
  { id: 102, name: "詹姆斯", gender: "male" as const },
  { id: 103, name: "艾米丽", gender: "female" as const },
  { id: 104, name: "凯文", gender: "male" as const },
  { id: 105, name: "莉莉", gender: "female" as const },
] as const;

export type DemoUserId = (typeof DEMO_USERS)[number]["id"];
