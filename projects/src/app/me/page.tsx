import type { Metadata } from "next";
import { MyProfileView } from "@/components/my-profile-view";

export const metadata: Metadata = {
  title: "我的画像",
};

export default function MePage() {
  return <MyProfileView />;
}
