/**
 * Former ha2 demo mutual crush seed (111@111 / 林清).
 * Removed (HX-19): no auto-seeded test partners.
 */

export const HA2_DEMO_USER_ID = "ha2-demo-111";
export const HA2_DEMO_CRUSH_ID = "ha2-demo-crush-111-linqing";
export const HA2_DEMO_CANDIDATE_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

/** No-op kept so call sites compile until fully removed. */
export async function ensureDemoMutualCrush(userId: string): Promise<{
  seeded: boolean;
  crushId: string | null;
}> {
  void userId;
  return { seeded: false, crushId: null };
}
