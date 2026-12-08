"use client";

import { kitchenPath } from "@/modules/kitchen-rooms/lib/kitchen-paths";
import React from "react";
import { useRouter } from "next/navigation";
import { ProjectSetupPageView } from "@/modules/kitchen-rooms/components/studio/project-setup-page-view";
import { useProject } from "@/modules/kitchen-rooms/context/project-context";
import { NewProjectConfig } from "@/modules/kitchen-rooms/components/studio/new-project-modal";
import { RoomTemplate } from "@/modules/kitchen-rooms/types/templates";

export default function CreateProjectPage() {
  const router = useRouter();
  const { createScratchProject, applyTemplate } = useProject();

  const handleCreate = async (config: NewProjectConfig) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Projects");
      sessionStorage.setItem("canvas_origin_href", "/recent-projects");
    } catch {}
    const newId = await createScratchProject(config);
    router.push(kitchenPath(`/canvas/${newId}`));
  };

  const handleApplyTemplate = async (template: RoomTemplate, customName?: string) => {
    try {
      sessionStorage.setItem("canvas_origin_label", "Templates");
      sessionStorage.setItem("canvas_origin_href", "/templates");
    } catch {}
    const newId = await applyTemplate(template, customName);
    router.push(kitchenPath(`/canvas/${newId}`));
  };

  return (
    <div className="fixed inset-0 z-50 bg-white">
      <ProjectSetupPageView
        onCreateProject={handleCreate}
        onApplyTemplate={handleApplyTemplate}
        onSelectTemplates={() => router.push(kitchenPath("/templates"))}
        onClose={() => router.push(kitchenPath("/"))}
        defaultProjectName=""
      />
    </div>
  );
}
