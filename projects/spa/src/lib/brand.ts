/** Someone — general social + personal agent (not dating-only). */
export const BRAND_NAME = "Someone";
export const BRAND_TAGLINE = "目的就是让我理解你";
export const BRAND_SUPPORT =
  "了解越深，再按你的需求推荐合适的人——恋爱、兴趣、共事、求职、陌生人都行。";

export const DEMO_USERS = [
  { id: 101, name: "苏菲亚" },
  { id: 102, name: "詹姆斯" },
  { id: 103, name: "艾米丽" },
  { id: 104, name: "凯文" },
  { id: 105, name: "莉莉" },
] as const;

export type DemoUserId = (typeof DEMO_USERS)[number]["id"];
