import { ImmersiveFirstLogin } from "@/components/immersive-first-login";

export const dynamic = "force-dynamic";

/** 网站首页：所有人从 VIA 首页开始（无论是否登录、是否完成过引导）。 */
export default function Home() {
  return <ImmersiveFirstLogin />;
}
