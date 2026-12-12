/**
 * Inbound interest types for ha2「收到的心动」.
 * Fixture demo rows removed (HX-19).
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

/** Empty: no seeded fake inbound interests. */
export const MOCK_RECEIVED_INTERESTS: ReceivedInterestFixture[] = [];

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
