"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface VerificationItem {
  id: string;
  label: string;
  desc: string;
  status: "pending" | "verified" | "unverified";
}

export default function VerificationPage() {
  const router = useRouter();
  const [items, setItems] = useState<VerificationItem[]>([
    {
      id: "identity",
      label: "身份认证",
      desc: "上传身份证正反面",
      status: "unverified",
    },
    {
      id: "education",
      label: "学历认证",
      desc: "上传学历证书",
      status: "unverified",
    },
    {
      id: "income",
      label: "收入认证",
      desc: "上传收入证明",
      status: "unverified",
    },
  ]);

  const handleUpload = (id: string) => {
    // Mock upload - in production, this would open a file picker and upload to Supabase Storage
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "pending" } : item
      )
    );
    
    // Simulate verification after 2 seconds
    setTimeout(() => {
      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: "verified" } : item
        )
      );
    }, 2000);
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-[#0E0B1A] to-[#1A1430]">
      {/* Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-white/5 bg-[#0E0B1A]/80 px-4 py-3 backdrop-blur-xl">
        <button
          onClick={() => router.back()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-[#F2EDE5] transition-all hover:bg-white/10"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h1 className="text-lg font-medium text-[#F2EDE5]">真实性认证</h1>
      </header>

      <main className="flex-1 px-4 py-6">
        {/* Description */}
        <div className="mb-6 rounded-2xl border border-[#F5C9A8]/20 bg-[#F5C9A8]/5 p-4">
          <p className="text-sm leading-relaxed text-[#F5C9A8]">
            完成认证可提升匹配准确度，让其他用户更信任你。所有信息仅用于验证，不会公开显示。
          </p>
        </div>

        {/* Verification Items */}
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl border border-white/5 bg-white/[0.03] p-5"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="text-base font-medium text-[#F2EDE5]">
                    {item.label}
                  </h3>
                  <p className="mt-1 text-sm text-[#9C95A8]">{item.desc}</p>
                </div>
                
                <div className="ml-4">
                  {item.status === "verified" ? (
                    <div className="flex items-center gap-1.5 text-[#7DD3C0]">
                      <CheckCircle className="h-4 w-4" />
                      <span className="text-sm">已认证</span>
                    </div>
                  ) : item.status === "pending" ? (
                    <span className="text-sm text-[#E8B57F]">审核中</span>
                  ) : (
                    <button
                      onClick={() => handleUpload(item.id)}
                      className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-[#F2EDE5] transition-all hover:border-white/20 hover:bg-white/10"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      上传
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
