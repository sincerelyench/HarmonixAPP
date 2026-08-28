#!/usr/bin/env tsx
/**
 * Seed ha2 demo user 111@111 with a mutual crush (林清) + opener message.
 * Usage (from projects/): pnpm exec tsx scripts/seed-demo-crush.ts
 */
import { ensureDemoMutualCrush, HA2_DEMO_USER_ID } from "../src/lib/ha2-crush-seed";

async function main() {
  const result = await ensureDemoMutualCrush(HA2_DEMO_USER_ID);
  console.log(JSON.stringify({ ok: true, ...result }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
