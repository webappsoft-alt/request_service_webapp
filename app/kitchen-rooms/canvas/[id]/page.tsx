"use client";

import dynamic from "next/dynamic";

const CanvasPage = dynamic(() => import("../page"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#f1f5f9] text-sm text-slate-500">
      Loading design studio...
    </div>
  ),
});

export default CanvasPage;
