import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest } from "next/server";
import HomeClient from "./home-client";
import { resolveHa2UserFromRequest } from "@/lib/ha2-auth";
import { hasCompletedImmersiveOnboarding } from "@/lib/onboarding-status";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams?: Promise<{ redo?: string }>;
}) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("ha2_session")?.value;
  const guestCookie = cookieStore.get("ha2_guest_session")?.value;
  if (!sessionCookie && !guestCookie) {
    redirect("/onboarding");
  }

  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") || headerStore.get("host") || "localhost";
  const proto = headerStore.get("x-forwarded-proto") || "https";
  const cookieHeader = [
    sessionCookie ? `ha2_session=${sessionCookie}` : null,
    guestCookie ? `ha2_guest_session=${guestCookie}` : null,
  ]
    .filter(Boolean)
    .join("; ");
  const request = new NextRequest(`${proto}://${host}/ha2`, {
    headers: {
      cookie: cookieHeader,
    },
  });
  const user = await resolveHa2UserFromRequest(request);
  const params = searchParams ? await searchParams : {};
  if (!user) {
    redirect("/onboarding");
  }
  if (params.redo !== "1" && !hasCompletedImmersiveOnboarding(user)) {
    redirect("/onboarding");
  }

  return (
    <HomeClient
      initialUser={
        user
          ? {
              id: user.id,
              email: user.email,
              nickname: user.nickname,
              age: user.age,
              gender: user.gender,
              profile: (user.profile as Record<string, unknown> | null) ?? null,
              isGuest: user.isGuest,
            }
          : null
      }
    />
  );
}
