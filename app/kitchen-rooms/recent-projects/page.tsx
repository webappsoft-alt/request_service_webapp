"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { Suspense } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { StartingSidebar } from "@/modules/kitchen-rooms/components/studio/starting-sidebar";
import { StudioNavbar } from "@/modules/kitchen-rooms/components/studio/studio-navbar";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";

const RecentProjectsCardsView = dynamic(
  () =>
    import("@/modules/kitchen-rooms/components/studio/recent-projects-cards-view").then(
      (module) => module.RecentProjectsCardsView,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
        Loading recent projects...
      </div>
    ),
  },
);

function RecentProjectsContent() {
  const router = useRouter();
  const { loadRecentProject } = useProject();

  const handleNavigateMode = (mode: "overview" | "menu" | "scratch" | "templates" | "recent") => {
    if (mode === "scratch") {
      router.push(kitchenPath("/create-project"));
    } else if (mode === "templates") {
      router.push(kitchenPath("/templates"));
    } else if (mode === "overview" || mode === "menu") {
      router.push(kitchenPath("/"));
    }
  };

  const handleLoadRecentProject = (id: string) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Recent Projects");
      sessionStorage.setItem("canvas_origin_href", "/recent-projects");
    } catch {}
    loadRecentProject(id);
    router.push(kitchenPath(`/canvas/${id}`));
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-[#f1f5f9] text-foreground relative select-none">
      <StartingSidebar
        setupMode="recent"
        onSetSetupMode={handleNavigateMode}
        selectedTemplateCategory="kitchen"
        onSelectTemplateCategory={(cat) => router.push(kitchenPath(`/templates?category=${cat}`))}
        onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#f8fafc]">
        <StudioNavbar
          isCanvas={false}
          pageTitle="Recent Projects"
          onOpenNotifications={() => router.push(kitchenPath("/"))}
        />

        <main className="flex-1 min-w-0 h-full overflow-hidden bg-[#f8fafc]">
          <RecentProjectsCardsView
            onLoadRecentProject={handleLoadRecentProject}
            onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
            onBackToOverview={() => router.push(kitchenPath("/"))}
          />
        </main>
      </div>
    </div>
  );
}

export default function RecentProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-[#f1f5f9] text-xs font-semibold text-slate-500">
          Loading recent projects...
        </div>
      }
    >
      <RecentProjectsContent />
    </Suspense>
  );
}
