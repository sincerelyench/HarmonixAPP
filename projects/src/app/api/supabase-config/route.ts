import { NextResponse } from "next/server";

// Avoid importing `@/storage/database/supabase-client` here: that module
// top-level-imports `coze-coding-dev-sdk`, which crashes Next 16.1 page-data
// collection (`TypeError: A.Q.add is not a function`).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const url = process.env.COZE_SUPABASE_URL;
    const anonKey = process.env.COZE_SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
      return NextResponse.json(
        { error: "Supabase credentials not configured" },
        { status: 500 }
      );
    }

    return NextResponse.json({ url, anonKey });
  } catch (error) {
    console.error("Failed to get Supabase config:", error);
    return NextResponse.json(
      { error: "Failed to get Supabase config" },
      { status: 500 }
    );
  }
}
