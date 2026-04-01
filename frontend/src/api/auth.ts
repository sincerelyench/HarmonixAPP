import { apiRequest } from "./client";

export type WxLoginResponse = {
  access_token: string;
  token_type: string;
  user_id: number;
  is_new_user: boolean;
};

/**
 * Exchange a WeChat login code (or raw openid in dev mode) for a JWT.
 * In dev mode, pass the user_id as a string — the backend will treat it
 * as a raw openid and upsert/find the user with that seed openid.
 */
export async function wxLogin(code: string): Promise<WxLoginResponse> {
  return apiRequest<WxLoginResponse>("/auth/wx_login", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}
