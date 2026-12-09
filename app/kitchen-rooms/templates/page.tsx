"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { StartingSidebar } from "@/modules/kitchen-rooms/components/studio/starting-sidebar";
import { StudioNavbar } from "@/modules/kitchen-rooms/components/studio/studio-navbar";
import { TemplatesCardsView } from "@/modules/kitchen-rooms/components/studio/templates-cards-view";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { RoomTemplate } from "@/modules/kitchen-rooms/types/templates";

function TemplatesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { applyTemplate } = useProject();

  const initialCat = searchParams.get("category") === "bathroom" ? "bathroom" : "kitchen";
  const [selectedCategory, setSelectedCategory] = useState<"kitchen" | "bathroom">(initialCat);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const cat = searchParams.get("category");
    if (cat === "bathroom" || cat === "kitchen") {
      setSelectedCategory(cat);
    }
  }, [searchParams]);

  const handleNavigateMode = (mode: "overview" | "menu" | "scratch" | "templates" | "recent") => {
    if (mode === "scratch") {
      router.push(kitchenPath("/create-project"));
    } else if (mode === "recent") {
      router.push(kitchenPath("/recent-projects"));
    } else if (mode === "overview" || mode === "menu") {
      router.push(kitchenPath("/"));
    }
  };

  const handleSelectTemplate = async (template: RoomTemplate) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Templates");
      sessionStorage.setItem("canvas_origin_href", "/templates");
    } catch {}
    const newId = await applyTemplate(template);
    router.push(kitchenPath(`/canvas/${newId}`));
  };

  return (
    <div className="flex h-dvh min-w-0 overflow-hidden bg-[#f1f5f9] text-foreground relative select-none">
      <StartingSidebar
        setupMode="templates"
        onSetSetupMode={(mode) => {
          setIsMobileSidebarOpen(false);
          handleNavigateMode(mode);
        }}
        selectedTemplateCategory={selectedCategory}
        onSelectTemplateCategory={(cat) => {
          setIsMobileSidebarOpen(false);
          setSelectedCategory(cat);
          router.push(kitchenPath(`/templates?category=${cat}`));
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

      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-[#f8fafc]">
        <StudioNavbar
          isCanvas={false}
          pageTitle={`Room Templates · ${selectedCategory === "kitchen" ? "Kitchens" : "Bathrooms"}`}
          onOpenNotifications={() => router.push(kitchenPath("/"))}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((open) => !open)}
          isMobileSidebarOpen={isMobileSidebarOpen}
        />

        <main className="flex-1 min-w-0 min-h-0 overflow-hidden bg-[#f8fafc]">
          <TemplatesCardsView
            category={selectedCategory}
            onSelectCategory={(cat) => {
              setSelectedCategory(cat);
              router.push(kitchenPath(`/templates?category=${cat}`));
            }}
            onSelectTemplate={handleSelectTemplate}
            onBackToOverview={() => router.push(kitchenPath("/"))}
          />
        </main>
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  return (
    <Suspense
      fallback={
        <div className="h-dvh w-full flex items-center justify-center bg-[#f1f5f9] text-xs font-semibold text-slate-500">
          Loading templates...
        </div>
      }
    >
      <TemplatesPageContent />
    </Suspense>
  );
}
