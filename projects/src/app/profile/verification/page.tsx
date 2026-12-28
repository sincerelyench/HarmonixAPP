"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthenticityPanel } from "@/components/authenticity-panel";

export default function VerificationPage() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.push("/profile")}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[#F2EDE5]"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-medium text-[#F2EDE5]">真实性资料</h1>
      </header>
      <main className="flex-1 px-4 py-6">
        <AuthenticityPanel />
      </main>
    </div>
  );
}
