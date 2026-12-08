"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, Lock } from "lucide-react";
import {
  ClientReviewPortal,
  type PublicSharePayload,
} from "@/modules/kitchen-rooms/components/studio/client-review-portal";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";
import { ProjectProvider } from "@/modules/kitchen-rooms/context/project-context";

function SharedReviewContent() {
  const params = useParams<{ token: string }>();
  const token = params?.token || "";

  const [data, setData] = useState<PublicSharePayload | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadReview = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await ProjectApi.getSharedReview(token);
      if (!res?.success || !res?.data) {
        setErrorMsg(res?.error || "This review link is invalid or expired.");
        setData(null);
      } else {
        setData(res.data);
        setErrorMsg(null);
      }
    } catch {
      setErrorMsg("Unable to load shared project review.");
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadReview();
  }, [loadReview]);

  const handlePublicAction = async (payload: Record<string, any>) => {
    if (!token) return;
    const res = await ProjectApi.submitSharedReview(token, payload);
    if (!res?.success || !res?.data) {
      throw new Error(res?.error || "Failed to save response.");
    }
    setData(res.data);
  };

  if (isLoading) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] flex flex-col items-center justify-center p-6 text-slate-500 text-sm">
        <div className="w-8 h-8 rounded-full border-2 border-[#003f7d]/20 border-t-[#003f7d] animate-spin mb-3" />
        <span>Loading client design review...</span>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-dvh bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h1 className="text-base font-semibold text-slate-900">
            Review link unavailable
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            {errorMsg ||
              "This shareable review link may have been disabled or expired. Please contact your designer for an updated link."}
          </p>
          <div className="pt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <Lock className="w-3.5 h-3.5" />
            <span>Protected client portal</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-hidden">
      <ClientReviewPortal
        hideHeader={false}
        publicData={data}
        onPublicAction={handlePublicAction}
      />
    </div>
  );
}

export default function PublicShareReviewPage() {
  return (
    <ProjectProvider>
      <SharedReviewContent />
    </ProjectProvider>
  );
}
