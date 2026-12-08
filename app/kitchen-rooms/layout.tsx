import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProjectProvider } from "@/modules/kitchen-rooms/context/project-context";
import "./kitchen-rooms.css";

export const metadata: Metadata = {
  title: "Kitchen & Bathroom Design Studio",
  description:
    "2D/3D kitchen and bathroom remodeling planner with estimating, parametric cabinetry, and client review.",
  alternates: { canonical: "/kitchen-rooms" },
};

/**
 * Kitchen Rooms design studio. Toasts use the site-wide <Toaster /> from
 * AppProviders; styles specific to the studio are scoped to `.kitchen-rooms-app`.
 */
export default function KitchenRoomsLayout({ children }: { children: ReactNode }) {
  return (
    <div
      id="main-content"
      className="kitchen-rooms-app flex min-h-dvh flex-1 flex-col overflow-x-clip bg-background text-foreground antialiased"
    >
      <ProjectProvider>{children}</ProjectProvider>
    </div>
  );
}
