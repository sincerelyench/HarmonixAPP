import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { getVerifyStatus, uploadVerifyDocument } from "../api/verification";
import { PageSkeleton } from "../components/PageSkeleton";
import { VerificationBadge } from "../components/VerificationBadge";
import { useAppStore } from "../store/app";
import { useToastStore } from "../store/toast";

const DOC_TYPES = ["photo", "degree", "salary", "video", "id_card"] as const;

const DOC_TYPE_LABELS: Record<string, string> = {
  photo: "照片",
  degree: "学历证明",
  salary: "收入证明",
  video: "视频认证",
  id_card: "身份证",
};

export function VerifyPage() {
  const userId = useAppStore((s) => s.currentUserId);
  const pushToast = useToastStore((s) => s.push);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [selectedDocType, setSelectedDocType] = useState<string>("photo");
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["verify", userId],
    queryFn: () => getVerifyStatus(userId)
  });

  const uploadMutation = useMutation({
    mutationFn: async (docType: string) => {
      const file = fileRef.current?.files?.[0];
      if (!file) throw new Error("未选择文件");
      return uploadVerifyDocument(userId, docType, file);
    },
    onSuccess: async () => {
      pushToast("success", "文件上传成功");
      setUploadingType(null);
      await statusQuery.refetch();
    },
    onError: (error) => {
      const msg = (error as Error).message === "No file selected" ? "未选择文件" : (error as Error).message;
      pushToast("error", msg);
      setUploadingType(null);
    }
  });

  const apiDocs = statusQuery.data?.documents ?? [];
  const mergedDocs = DOC_TYPES.map((docType) => {
    const found = apiDocs.find((d) => d.doc_type === docType);
    return found ?? { doc_type: docType, status: "pending" };
  });

  const openFilePicker = (docType: string) => {
    setSelectedDocType(docType);
    setUploadingType(docType);
    fileRef.current?.click();
  };

  const handleFileChange = () => {
    const chosen = uploadingType ?? selectedDocType;
    uploadMutation.mutate(chosen);
  };

  if (statusQuery.isLoading) {
    return <PageSkeleton rows={5} />;
  }

  if (statusQuery.isError) {
    return <section className="rounded-3xl bg-red-50 p-4 text-sm text-red-600">{(statusQuery.error as Error).message}</section>;
  }

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold text-slate-900">认证中心</h1>

      <div className="rounded-3xl bg-white p-4 shadow-sm space-y-3">
        <p className="text-sm font-semibold text-slate-800">已选类型：{DOC_TYPE_LABELS[selectedDocType] ?? selectedDocType}</p>
        <div className="grid grid-cols-2 gap-2">
          {DOC_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedDocType(type)}
              className="rounded-xl px-3 py-2 text-xs font-medium border transition"
              style={{
                borderColor: selectedDocType === type ? "#8B3A3A" : "#e2e8f0",
                background: selectedDocType === type ? "#fdf2f2" : "#fff",
                color: selectedDocType === type ? "#8B3A3A" : "#64748b"
              }}
            >
              {DOC_TYPE_LABELS[type] ?? type}
            </button>
          ))}
        </div>
        <button
          className="w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-60"
          type="button"
          onClick={() => openFilePicker(selectedDocType)}
          disabled={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? "上传中..." : "上传所选文件"}
        </button>
      </div>

      <input ref={fileRef} type="file" className="hidden" onChange={handleFileChange} />

      <div className="grid grid-cols-1 gap-3">
        {mergedDocs.map((doc) => (
          <VerificationBadge
            key={doc.doc_type}
            type={doc.doc_type}
            status={doc.status}
            uploading={uploadMutation.isPending && uploadingType === doc.doc_type}
            onUpload={() => openFilePicker(doc.doc_type)}
          />
        ))}
      </div>
    </section>
  );
}
