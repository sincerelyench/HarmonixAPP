/**
 * Demo inbound interests for ha2「收到的心动」.
 * Fixture data only — not LLM scoring; status stays pending until user declines/confirms.
 */

export type ReceivedInterestFixture = {
  match_id: string;
  requester_user_id: string;
  score: number;
  status: string;
  ai_reason_text: string;
  wait_deadline: string;
  profile: {
    nickname: string;
    age: number;
    occupation: string | null;
    location: string | null;
    photo_url: string | null;
    matched_preferences: string[];
    risk_flags: string[];
    verification_status: string;
  };
};

function deadlineInDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export const MOCK_RECEIVED_INTERESTS: ReceivedInterestFixture[] = [
  {
    match_id: "ha2-recv-zhouyu",
    requester_user_id: "recv-zhouyu-001",
    score: 0.84,
    status: "pending",
    ai_reason_text:
      "对方先确认了对你感兴趣。你们在沟通节奏与家庭观上较接近（确定性说明，非排序）。",
    wait_deadline: deadlineInDays(4),
    profile: {
      nickname: "周予",
      age: 30,
      occupation: "咨询顾问",
      location: "上海",
      photo_url: null,
      matched_preferences: ["稳定沟通", "家庭观一致"],
      risk_flags: [],
      verification_status: "unverified",
    },
  },
  {
    match_id: "ha2-recv-hanmo",
    requester_user_id: "recv-hanmo-002",
    score: 0.76,
    status: "pending",
    ai_reason_text:
      "对方表达了兴趣。生活方式契合度中等偏上，可再了解长期规划（确定性说明）。",
    wait_deadline: deadlineInDays(1),
    profile: {
      nickname: "韩墨",
      age: 28,
      occupation: "建筑师",
      location: "杭州",
      photo_url: null,
      matched_preferences: ["成长型"],
      risk_flags: ["异地需沟通"],
      verification_status: "unverified",
    },
  },
];

export const FEEDBACK_TAG_OPTIONS = [
  "性格不符",
  "距离太远",
  "年龄差距大",
  "价值观不同",
  "兴趣爱好差异",
  "外貌不符合偏好",
  "生活方式不同",
  "暂时不想恋爱",
];

export type MatchPreferencesState = {
  minAge: number | null;
  maxAge: number | null;
  preferredGender: "male" | "female" | "any" | null;
  preferredLocations: string[];
  dealbreakers: string[];
  priorityTags: string[];
};

export const DEFAULT_MATCH_PREFERENCES: MatchPreferencesState = {
  minAge: null,
  maxAge: null,
  preferredGender: null,
  preferredLocations: [],
  dealbreakers: [],
  priorityTags: [],
};
