import { apiRequest } from "./client";

export type UserTraitItem = {
  trait_key: string;
  trait_value?: number | null;
  trait_text?: string | null;
  confidence?: number | null;
};

export type UserProfile = {
  id: number;
  nickname?: string | null;
  gender?: string | null;
  age?: number | null;
  location?: string | null;
  onboarding_stage: string;
  traits: UserTraitItem[];
};

export async function onboardUser(user_id: number, chat_history: string) {
  return apiRequest<{ user_id: number; onboarding_stage: string; traits: UserTraitItem[] }>("/user/onboard", {
    method: "POST",
    body: JSON.stringify({ user_id, chat_history })
  });
}

export async function getUser(userId: number) {
  return apiRequest<UserProfile>(`/user/${userId}`);
}

export async function patchUser(userId: number, payload: Partial<Pick<UserProfile, "nickname" | "gender" | "age" | "location">>) {
  return apiRequest<UserProfile>(`/user/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}
