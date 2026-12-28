/** 高效模式：按 8 个维度直问档案。清单来自产品给定问题，每维 4 题。不要用心动/审美/过去遗憾/未来生活包装。 */

export const DIRECT_ONBOARD_DIMENSIONS = [
  "个人背景",
  "家庭环境",
  "成长经历",
  "情感经历",
  "性格与沟通",
  "生活方式",
  "婚恋规划",
  "伴侣期待",
] as const;

export type DirectOnboardDimension = (typeof DIRECT_ONBOARD_DIMENSIONS)[number];

export interface DirectOnboardQuestion {
  id: string;
  group: string;
  question: string;
  fieldKeys: string[];
}

export const DIRECT_ONBOARD_QUESTIONS: DirectOnboardQuestion[] = [
  // 1. 个人背景
  {
    id: "bg-basic",
    group: "个人背景",
    question:
      "可以简单介绍一下你的个人情况吗？包括年龄、籍贯、学历、毕业院校、身高等。",
    fieldKeys: ["age", "origin", "education", "school", "height"],
  },
  {
    id: "bg-work",
    group: "个人背景",
    question:
      "你目前从事什么工作？工作性质、收入水平以及工作强度大概是怎样的？",
    fieldKeys: [
      "occupation",
      "industry",
      "work_type",
      "role",
      "personal_income",
      "workload",
    ],
  },
  {
    id: "bg-living",
    group: "个人背景",
    question:
      "你目前的居住情况和经济状况是怎样的？比如住房、车辆、经济独立程度等。",
    fieldKeys: [
      "city",
      "housing",
      "vehicle",
      "financial_independence",
      "financial_status",
      "assets_debt",
      "mortgage",
    ],
  },
  {
    id: "bg-plan",
    group: "个人背景",
    question:
      "未来3—5年，你在职业发展和定居城市方面有什么规划？",
    fieldKeys: ["career_plan", "settlement_city", "relocation_flexibility"],
  },
  // 2. 家庭环境
  {
    id: "family-basic",
    group: "家庭环境",
    question:
      "可以介绍一下你的家庭情况吗？比如父母的职业、家庭所在地、是否有兄弟姐妹等。",
    fieldKeys: ["parents_occupation", "family_location", "siblings"],
  },
  {
    id: "family-climate",
    group: "家庭环境",
    question:
      "你从小的家庭氛围是怎样的？父母之间以及你和父母之间的关系怎么样？",
    fieldKeys: [
      "family_climate",
      "parents_relationship",
      "parent_child_relationship",
    ],
  },
  {
    id: "family-expect",
    group: "家庭环境",
    question:
      "父母对你的婚恋有什么期待或要求？他们会在多大程度上参与你的择偶决定？",
    fieldKeys: ["parental_expectations", "parental_influence"],
  },
  {
    id: "family-boundary",
    group: "家庭环境",
    question:
      "你希望未来的小家庭和双方父母保持怎样的关系？比如居住安排、经济支持和生活边界。",
    fieldKeys: [
      "parent_living",
      "parent_support",
      "family_obligations",
      "family_boundaries",
    ],
  },
  // 3. 成长经历
  {
    id: "growth-events",
    group: "成长经历",
    question:
      "在你的成长过程中，有哪些经历对你的人生或者性格产生了比较大的影响？",
    fieldKeys: ["formative_events", "formative_impact"],
  },
  {
    id: "growth-self",
    group: "成长经历",
    question:
      "如果让你评价自己，你觉得自己是一个什么样的人？你的优势和不足分别是什么？",
    fieldKeys: ["self_description", "strengths", "weaknesses"],
  },
  {
    id: "growth-priorities",
    group: "成长经历",
    question: "在现阶段的人生中，你最看重的三件事情是什么？为什么？",
    fieldKeys: ["priorities", "priority_reasons"],
  },
  {
    id: "growth-ideal",
    group: "成长经历",
    question:
      "你理想中的人生状态是什么样的？你希望未来的伴侣如何参与其中？",
    fieldKeys: ["ideal_life", "partner_involvement"],
  },
  // 4. 情感经历
  {
    id: "past-count",
    group: "情感经历",
    question:
      "你过去有过几段比较正式的恋爱经历？分别持续了多长时间？",
    fieldKeys: ["relationship_count", "relationship_durations"],
  },
  {
    id: "past-breakup",
    group: "情感经历",
    question:
      "上一段感情结束的主要原因是什么？回过头看，你从这段关系中学到了什么？",
    fieldKeys: ["breakup_reason", "lessons_learned"],
  },
  {
    id: "past-single",
    group: "情感经历",
    question:
      "你目前单身多久了？你认为自己一直单身的主要原因是什么？",
    fieldKeys: ["single_duration", "single_reason"],
  },
  {
    id: "past-dynamics",
    group: "情感经历",
    question:
      "在过去的感情中，你最享受的相处状态是什么？最不能接受的又是什么？",
    fieldKeys: ["preferred_dynamics", "unacceptable_dynamics"],
  },
  // 5. 性格与沟通
  {
    id: "comm-initiative",
    group: "性格与沟通",
    question:
      "你觉得自己在亲密关系中是比较主动还是被动的？你通常会怎样表达喜欢和关心？",
    fieldKeys: ["initiative", "affection_style"],
  },
  {
    id: "comm-stress",
    group: "性格与沟通",
    question:
      "当你有负面情绪或者遇到压力时，你更希望伴侣陪伴、安慰你，还是给你独处的空间？",
    fieldKeys: ["stress_response", "support_preference"],
  },
  {
    id: "comm-conflict",
    group: "性格与沟通",
    question:
      "如果你和伴侣发生争执或意见不一致，你通常会怎么处理？可以举一个实际的例子吗？",
    fieldKeys: ["conflict_style", "conflict_example"],
  },
  {
    id: "comm-discomfort",
    group: "性格与沟通",
    question:
      "当伴侣的某些行为让你感到不舒服时，你会直接表达、暂时回避，还是倾向于自己消化？",
    fieldKeys: ["discomfort_expression", "avoidance_pattern"],
  },
  // 6. 生活方式
  {
    id: "life-routine",
    group: "生活方式",
    question:
      "你平时的工作日和周末一般是怎么度过的？有哪些长期坚持的兴趣爱好？",
    fieldKeys: ["weekday_routine", "weekend_routine", "hobbies"],
  },
  {
    id: "life-social",
    group: "生活方式",
    question:
      "你是一个比较喜欢社交的人，还是更享受独处？你希望伴侣与你保持怎样的相处频率？",
    fieldKeys: ["social_preference", "solitude", "togetherness_frequency"],
  },
  {
    id: "life-spending",
    group: "生活方式",
    question:
      "你的消费观和储蓄观是怎样的？平时比较愿意在哪些方面花钱？你认为家庭年收入是多少比较满意的。",
    fieldKeys: [
      "spending_values",
      "saving_values",
      "spending_priorities",
      "target_household_income",
    ],
  },
  {
    id: "life-boundary",
    group: "生活方式",
    question:
      "你有哪些比较固定的生活习惯或比较在意的生活边界？例如作息、卫生、烟酒、宠物等。",
    fieldKeys: [
      "sleep_schedule",
      "hygiene",
      "smoking",
      "drinking",
      "pets",
      "lifestyle_boundaries",
    ],
  },
  // 7. 婚恋规划
  {
    id: "plan-motivation",
    group: "婚恋规划",
    question:
      "你为什么选择在现阶段寻找伴侣？更多是希望谈恋爱，还是已经有比较明确的结婚计划？",
    fieldKeys: ["relationship_motivation", "marriage_intent", "marital_history"],
  },
  {
    id: "plan-timeline",
    group: "婚恋规划",
    question:
      "如果遇到合适的人，你希望在多长时间内确定关系、进入婚姻？",
    fieldKeys: ["relationship_timeline", "marriage_timeline"],
  },
  {
    id: "plan-children",
    group: "婚恋规划",
    question:
      "你对生育有什么想法？是否希望有孩子？对于未来的生育和育儿安排有什么期待？",
    fieldKeys: [
      "children_intent",
      "fertility_timeline",
      "parenting_plan",
      "existing_children",
    ],
  },
  {
    id: "plan-married",
    group: "婚恋规划",
    question:
      "你理想中的婚后生活是什么样的？对于家庭经济管理、家务分工、事业发展有什么想法？",
    fieldKeys: ["married_life", "household_finance", "chores", "dual_career"],
  },
  // 8. 伴侣期待
  {
    id: "partner-facts",
    group: "伴侣期待",
    question:
      "你希望未来的伴侣具备哪些客观条件？比如年龄、身高、学历、职业、收入、外形、家庭背景等。",
    fieldKeys: [
      "partner_age_preference",
      "partner_height_preference",
      "partner_education_preference",
      "partner_occupation_preference",
      "partner_income_preference",
      "partner_appearance_preference",
      "partner_family_background_preference",
    ],
  },
  {
    id: "partner-traits",
    group: "伴侣期待",
    question:
      "在性格、价值观和相处方式上，你最希望对方具备哪些特质？",
    fieldKeys: ["partner_traits", "partner_values", "partner_dynamics"],
  },
  {
    id: "partner-requirements",
    group: "伴侣期待",
    question:
      "在所有择偶条件中，哪些是必须满足的，哪些是可以适当放宽的？有哪些是你绝对不能接受的？",
    fieldKeys: ["hard_requirements", "flexible_preferences", "dealbreakers"],
  },
  {
    id: "partner-needs",
    group: "伴侣期待",
    question:
      "你希望伴侣能够满足你哪些情感需求？你认为自己又能够为伴侣和这段关系提供什么？",
    fieldKeys: ["emotional_needs", "relationship_contribution"],
  },
];
