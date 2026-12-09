"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import { StartingSidebar } from "@/modules/kitchen-rooms/components/studio/starting-sidebar";
import { TemplatesCardsView } from "@/modules/kitchen-rooms/components/studio/templates-cards-view";
import { StudioNavbar } from "@/modules/kitchen-rooms/components/studio/studio-navbar";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { RoomTemplate } from "@/modules/kitchen-rooms/types/templates";

const StudioOverviewView = dynamic(
  () =>
    import("@/modules/kitchen-rooms/components/studio/studio-overview-view").then(
      (module) => module.StudioOverviewView,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center text-sm text-slate-500">
        Loading studio overview...
      </div>
    ),
  },
);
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

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { project, applyTemplate, loadRecentProject } = useProject();

  const initialMode = (searchParams.get("mode") as "overview" | "menu" | "templates" | "recent") || "overview";
  const initialCat = searchParams.get("category") === "bathroom" ? "bathroom" : "kitchen";

  const [setupMode, setSetupMode] = useState<"overview" | "menu" | "scratch" | "templates" | "recent">(initialMode);
  const [selectedTemplateCategory, setSelectedTemplateCategory] = useState<"kitchen" | "bathroom">(initialCat);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "templates" || mode === "recent" || mode === "overview" || mode === "menu") {
      setSetupMode(mode);
    }
    const cat = searchParams.get("category");
    if (cat === "bathroom" || cat === "kitchen") {
      setSelectedTemplateCategory(cat);
    }
  }, [searchParams]);

  const handleNavigateMode = (mode: "overview" | "menu" | "scratch" | "templates" | "recent") => {
    if (mode === "scratch") {
      router.push(kitchenPath("/create-project"));
    } else if (mode === "recent") {
      router.push(kitchenPath("/recent-projects"));
    } else if (mode === "templates") {
      router.push(kitchenPath(`/templates?category=${selectedTemplateCategory}`));
    } else {
      setSetupMode("overview");
      router.push(kitchenPath("/"));
    }
  };

  const handleSelectTemplateCategory = (cat: "kitchen" | "bathroom") => {
    setSelectedTemplateCategory(cat);
    router.push(kitchenPath(`/templates?category=${cat}`));
  };

  const handleSelectTemplate = async (template: RoomTemplate) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Templates");
      sessionStorage.setItem("canvas_origin_href", "/templates");
    } catch {}
    const newId = await applyTemplate(template);
    router.push(kitchenPath(`/canvas/${newId}`));
  };

  const handleLoadRecentProject = (id: string) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Projects");
      sessionStorage.setItem("canvas_origin_href", "/recent-projects");
    } catch {}
    loadRecentProject(id);
    router.push(kitchenPath(`/canvas/${id}`));
  };

  return (
    <div className="flex h-dvh min-w-0 overflow-hidden bg-[#f1f5f9] text-foreground relative select-none">
      {/* Desktop sidebar and mobile navigation drawer */}
      <StartingSidebar
        setupMode={setupMode}
        onSetSetupMode={(mode) => {
          setIsMobileSidebarOpen(false);
          handleNavigateMode(mode);
        }}
        selectedTemplateCategory={selectedTemplateCategory}
        onSelectTemplateCategory={(category) => {
          setIsMobileSidebarOpen(false);
          handleSelectTemplateCategory(category);
        }}
        onCreateFromScratch={() => {
          setIsMobileSidebarOpen(false);
          router.push(kitchenPath("/create-project"));
        }}
        isMobileOpen={isMobileSidebarOpen}
      />
      {isMobileSidebarOpen && (
        <button
          type="button"
          aria-label="Dismiss navigation overlay"
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-x-0 top-14 bottom-0 z-40 bg-slate-950/30 md:hidden"
        />
      )}

      {/* Main Workspace Column: Navbar on Top + Overview / Templates / Recent View below */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#f8fafc]">
        <StudioNavbar
          isCanvas={false}
          pageTitle={
            setupMode === "templates"
              ? `Room Templates · ${selectedTemplateCategory === "kitchen" ? "Kitchens" : "Bathrooms"}`
              : setupMode === "recent"
              ? "Recent Projects"
              : "Overview"
          }
          onOpenNotifications={() => setSetupMode("overview")}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((open) => !open)}
          isMobileSidebarOpen={isMobileSidebarOpen}
        />

        <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[#f8fafc]">
          {setupMode === "templates" ? (
            <TemplatesCardsView
              category={selectedTemplateCategory}
              onSelectCategory={setSelectedTemplateCategory}
              onSelectTemplate={handleSelectTemplate}
              onBackToOverview={() => setSetupMode("overview")}
            />
          ) : setupMode === "recent" ? (
            <RecentProjectsCardsView
              onLoadRecentProject={handleLoadRecentProject}
              onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
              onBackToOverview={() => setSetupMode("overview")}
            />
          ) : (
            <StudioOverviewView
              onCreateFromScratch={() => router.push(kitchenPath("/create-project"))}
              onSelectTemplates={(cat) => {
                router.push(kitchenPath(cat ? `/templates?category=${cat}` : "/templates"));
              }}
              onSelectRecent={() => router.push(kitchenPath("/recent-projects"))}
              onLoadRecentProject={handleLoadRecentProject}
              onSelectTemplate={handleSelectTemplate}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-dvh w-full flex items-center justify-center bg-[#f1f5f9]">Loading...</div>}>
      <HomeContent />
    </Suspense>
  );
}
