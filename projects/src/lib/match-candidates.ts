/** ha2 match candidate types. Fixtures removed (HX-19) — list comes from real data only. */

export type MatchCandidateProfile = {
  appearance?: string;
  income?: string;
  personality?: string;
  values?: string;
  interests?: string[];
};

export type MatchCandidate = {
  id: string;
  nickname: string;
  age: number;
  gender: string;
  avatar: string | null;
  photos: string[];
  bio: string;
  location?: string | null;
  occupation?: string | null;
  risk_flags?: string[];
  profile: MatchCandidateProfile;
};

/** Empty: no seeded fake 合拍 candidates. */
export const MOCK_MATCH_CANDIDATES: MatchCandidate[] = [];

export function getMockCandidate(id: string): MatchCandidate | undefined {
  return MOCK_MATCH_CANDIDATES.find((c) => c.id === id);
}
