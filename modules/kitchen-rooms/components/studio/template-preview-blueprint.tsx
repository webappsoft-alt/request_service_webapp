import React from "react";
import { ROOM_TEMPLATES } from "@/modules/kitchen-rooms/types/templates";

interface TemplateBlueprintProps {
  templateId: string;
  category: "kitchen" | "bathroom";
  className?: string;
  borderless?: boolean;
}

/**
 * Architectural CAD layout mini-schematic for room starter templates on a clean, light background.
 * Uses real room flooring and cabinet finish colors with crisp architectural drafting lines.
 */
export const TemplateBlueprint: React.FC<TemplateBlueprintProps> = ({
  templateId,
  category,
  className = "w-full h-32",
  borderless = false,
}) => {
  const template = ROOM_TEMPLATES.find((t) => t.id === templateId);

  // Soft architectural floor tones based on template materials
  const floorFill = template?.materials?.flooring?.color
    ? `${template.materials.flooring.color}35`
    : "#f1f5f9";
  const cabinetFill = template?.materials?.cabinetFinish?.color || "#ffffff";
  const counterFill = template?.materials?.countertop?.color || "#f8fafc";

  const containerClasses = borderless
    ? `relative overflow-hidden flex items-center justify-center select-none ${className}`
    : `relative overflow-hidden rounded-xl bg-slate-50/80 border border-slate-200/90 flex items-center justify-center select-none ${className}`;

  return (
    <div className={containerClasses}>
      {/* Light Drafting Grid Background */}
      <svg
        className="absolute inset-0 w-full h-full opacity-60 pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id={`light-grid-${templateId}`}
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 14 0 L 0 0 0 14"
              fill="none"
              stroke="#e2e8f0"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#light-grid-${templateId})`} />
      </svg>

      {/* Blueprint Schematic by Template ID */}
      <div className="relative z-10 w-full h-full flex items-center justify-center p-2">
        {templateId === "kitchen-l-island" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="10"
              y="10"
              width="160"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* West Door opening with swing arc */}
            <line x1="10" y1="70" x2="10" y2="95" stroke={floorFill} strokeWidth="5" />
            <path
              d="M 10 70 A 25 25 0 0 1 35 95"
              fill="none"
              stroke="#0284c7"
              strokeDasharray="2,2"
              strokeWidth="1.2"
            />
            <line x1="10" y1="95" x2="35" y2="95" stroke="#0284c7" strokeWidth="1.8" />

            {/* South Window */}
            <rect x="65" y="108" width="45" height="4" fill="#bae6fd" stroke="#0284c7" strokeWidth="1" />

            {/* L-Shape Base Cabinets along North and West walls */}
            {/* North run */}
            <rect x="12" y="12" width="130" height="24" fill={counterFill} stroke="#334155" strokeWidth="1.2" />
            {/* West run */}
            <rect x="12" y="12" width="24" height="60" fill={counterFill} stroke="#334155" strokeWidth="1.2" />

            {/* Cooktop on North wall */}
            <rect x="52" y="14" width="28" height="20" fill="#1e293b" rx="2" />
            <circle cx="59" cy="20" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="73" cy="20" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="59" cy="29" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="73" cy="29" r="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />

            {/* Double Basin Sink on North run */}
            <rect x="92" y="14" width="26" height="18" fill="#ffffff" stroke="#0284c7" strokeWidth="1.2" rx="1.5" />
            <line x1="105" y1="14" x2="105" y2="32" stroke="#0284c7" strokeWidth="1" />
            <circle cx="105" cy="18" r="2" fill="#0284c7" />

            {/* Center Waterfall Island */}
            <rect
              x="50"
              y="56"
              width="65"
              height="28"
              fill={cabinetFill}
              stroke="#0f172a"
              strokeWidth="1.5"
              rx="3"
            />
            <rect x="53" y="59" width="59" height="22" fill={counterFill} stroke="#94a3b8" strokeWidth="0.8" rx="1.5" />
            <text x="82.5" y="73" fill="#0f172a" fontSize="7" fontWeight="bold" textAnchor="middle" letterSpacing="0.5">ISLAND</text>

            {/* Stool indicators */}
            <circle cx="65" cy="92" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="82" cy="92" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />
            <circle cx="100" cy="92" r="4.5" fill="#ffffff" stroke="#64748b" strokeWidth="1.2" />

            {/* Dimension text */}
            <text x="142" y="103" fill="#475569" fontSize="7.5" fontWeight="bold">14' × 12'</text>
          </svg>
        )}

        {templateId === "kitchen-u-shape-chef" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="10"
              y="10"
              width="160"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* U-Shape Cabinets: West, North, East walls */}
            <rect x="12" y="12" width="24" height="85" fill={counterFill} stroke="#334155" strokeWidth="1.2" />
            <rect x="12" y="12" width="156" height="24" fill={counterFill} stroke="#334155" strokeWidth="1.2" />
            <rect x="144" y="12" width="24" height="85" fill={counterFill} stroke="#334155" strokeWidth="1.2" />

            {/* North Scenic Window & Apron Sink */}
            <rect x="70" y="8" width="40" height="4" fill="#bae6fd" stroke="#0284c7" strokeWidth="1" />
            <rect x="74" y="14" width="32" height="20" fill="#ffffff" stroke="#0284c7" strokeWidth="1.2" rx="1.5" />
            <line x1="90" y1="14" x2="90" y2="34" stroke="#0284c7" strokeWidth="1" />

            {/* Gas Range Cooktop on West Wall */}
            <rect x="14" y="44" width="20" height="28" fill="#1e293b" rx="2" />
            <circle cx="20" cy="51" r="2.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="20" cy="65" r="2.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="28" cy="51" r="2.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />
            <circle cx="28" cy="65" r="2.5" fill="#ffffff" stroke="#94a3b8" strokeWidth="0.5" />

            {/* Built-in Refrigerator on East Wall */}
            <rect x="146" y="24" width="20" height="28" fill="#334155" stroke="#0f172a" strokeWidth="1" rx="1.5" />
            <text x="156" y="41" fill="#ffffff" fontSize="6" fontWeight="bold" textAnchor="middle">FRIDGE</text>

            {/* Tall Pantry on East Wall */}
            <rect x="146" y="56" width="20" height="24" fill={cabinetFill} stroke="#0f172a" strokeWidth="1" rx="1.5" />
            <text x="156" y="70" fill="#0f172a" fontSize="6" fontWeight="bold" textAnchor="middle">PANTRY</text>

            {/* Chef Center Workzone circle */}
            <circle cx="90" cy="68" r="16" fill="none" stroke="#0284c7" strokeDasharray="3,3" strokeWidth="1.2" />
            <text x="90" y="71" fill="#0369a1" fontSize="7" fontWeight="bold" textAnchor="middle">CHEF ZONE</text>

            {/* Entry Door on South Wall */}
            <line x1="60" y1="110" x2="88" y2="110" stroke={floorFill} strokeWidth="5" />
            <path d="M 60 110 A 28 28 0 0 1 88 82" fill="none" stroke="#0284c7" strokeDasharray="2,2" strokeWidth="1.2" />
            <line x1="60" y1="82" x2="88" y2="82" stroke="#0284c7" strokeWidth="1.8" />

            {/* Dimension */}
            <text x="140" y="103" fill="#475569" fontSize="7.5" fontWeight="bold">16' × 14'</text>
          </svg>
        )}

        {templateId === "kitchen-single-dining" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="10"
              y="10"
              width="160"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* North Full Linear Run */}
            <rect x="12" y="12" width="156" height="24" fill={counterFill} stroke="#334155" strokeWidth="1.2" />

            {/* Fridge */}
            <rect x="14" y="14" width="22" height="20" fill="#334155" rx="1.5" />
            <text x="25" y="27" fill="#ffffff" fontSize="6.5" fontWeight="bold" textAnchor="middle">REF</text>

            {/* Undermount Sink */}
            <rect x="68" y="14" width="28" height="18" fill="#ffffff" stroke="#0284c7" strokeWidth="1.2" rx="1.5" />
            <line x1="82" y1="14" x2="82" y2="32" stroke="#0284c7" strokeWidth="1" />

            {/* Slide-in Range */}
            <rect x="126" y="14" width="26" height="20" fill="#1e293b" rx="2" />
            <circle cx="134" cy="20" r="2.5" fill="#ffffff" />
            <circle cx="144" cy="20" r="2.5" fill="#ffffff" />
            <circle cx="134" cy="28" r="2.5" fill="#ffffff" />
            <circle cx="144" cy="28" r="2.5" fill="#ffffff" />

            {/* Center 6-Person Dining Table */}
            <rect
              x="50"
              y="60"
              width="60"
              height="30"
              fill="#b45309"
              stroke="#78350f"
              strokeWidth="1.5"
              rx="2.5"
            />
            <text x="80" y="78" fill="#ffffff" fontSize="7" fontWeight="bold" textAnchor="middle">DINING 72"</text>

            {/* Dining Chairs */}
            <rect x="56" y="48" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />
            <rect x="74" y="48" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />
            <rect x="92" y="48" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />
            <rect x="56" y="94" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />
            <rect x="74" y="94" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />
            <rect x="92" y="94" width="12" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1.5" />

            {/* South French Doors */}
            <line x1="120" y1="110" x2="155" y2="110" stroke={floorFill} strokeWidth="5" />
            <text x="137" y="105" fill="#0284c7" fontSize="6.5" fontWeight="bold" textAnchor="middle">PATIO</text>

            {/* Dimension */}
            <text x="18" y="103" fill="#475569" fontSize="7.5" fontWeight="bold">16' × 12'</text>
          </svg>
        )}

        {templateId === "bath-master-suite" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="10"
              y="10"
              width="160"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* West Wall: 72" Double Vanity */}
            <rect x="12" y="20" width="22" height="70" fill={cabinetFill} stroke="#0f172a" strokeWidth="1.2" rx="1.5" />
            {/* Sink 1 */}
            <ellipse cx="23" cy="38" rx="6" ry="8" fill="#ffffff" stroke="#0d9488" strokeWidth="1.2" />
            {/* Sink 2 */}
            <ellipse cx="23" cy="72" rx="6" ry="8" fill="#ffffff" stroke="#0d9488" strokeWidth="1.2" />
            <text x="23" y="57" fill="#0f172a" fontSize="5" fontWeight="bold" textAnchor="middle">DOUBLE</text>

            {/* North Wall Right: Freestanding Soaking Tub */}
            <rect x="90" y="14" width="55" height="28" rx="14" fill="#ffffff" stroke="#0f766e" strokeWidth="2" />
            <ellipse cx="117" cy="28" rx="20" ry="9" fill="#ccfbf1" stroke="#14b8a6" strokeWidth="1" />
            <circle cx="102" cy="28" r="2.5" fill="#0f766e" />
            <text x="117" y="30.5" fill="#0f766e" fontSize="6" fontWeight="bold" textAnchor="middle">SOAKING TUB</text>

            {/* East Wall: Frameless Glass Shower */}
            <rect x="130" y="55" width="38" height="52" fill="#f0fdfa" stroke="#0d9488" strokeWidth="1.5" />
            <line x1="130" y1="55" x2="168" y2="93" stroke="#5eead4" strokeWidth="0.8" strokeDasharray="3,3" />
            <line x1="130" y1="75" x2="168" y2="107" stroke="#5eead4" strokeWidth="0.8" strokeDasharray="3,3" />
            <circle cx="149" cy="81" r="3.5" fill="#ffffff" stroke="#0d9488" strokeWidth="1" />
            <text x="149" y="70" fill="#0f766e" fontSize="6.5" fontWeight="bold" textAnchor="middle">SHOWER</text>

            {/* South Wall: Toilet */}
            <rect x="75" y="86" width="16" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1" />
            <ellipse cx="83" cy="78" rx="7" ry="9" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />

            {/* Master Entry Door */}
            <line x1="38" y1="110" x2="62" y2="110" stroke={floorFill} strokeWidth="5" />
            <path d="M 38 110 A 24 24 0 0 1 62 86" fill="none" stroke="#0284c7" strokeDasharray="2,2" strokeWidth="1.2" />
            <line x1="38" y1="86" x2="62" y2="86" stroke="#0284c7" strokeWidth="1.8" />

            {/* Dimension */}
            <text x="142" y="45" fill="#475569" fontSize="7.5" fontWeight="bold">14' × 10'</text>
          </svg>
        )}

        {templateId === "bath-guest-full" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="20"
              y="10"
              width="140"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* North Wall: 36" Vanity */}
            <rect x="24" y="12" width="40" height="22" fill={cabinetFill} stroke="#0f172a" strokeWidth="1.2" rx="1.5" />
            <ellipse cx="44" cy="23" rx="8" ry="6" fill="#ffffff" stroke="#0d9488" strokeWidth="1.2" />
            <text x="44" y="25" fill="#0f172a" fontSize="5.5" fontWeight="bold" textAnchor="middle">VANITY</text>

            {/* North Wall: Toilet */}
            <rect x="76" y="14" width="16" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1" />
            <ellipse cx="84" cy="28" rx="6" ry="8" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />

            {/* Alcove Tub along South Wall */}
            <rect x="70" y="74" width="88" height="34" fill="#ffffff" stroke="#0f766e" strokeWidth="1.8" rx="2" />
            <rect x="76" y="78" width="76" height="26" rx="8" fill="#ccfbf1" stroke="#0f766e" strokeWidth="1" />
            <circle cx="86" cy="91" r="2.5" fill="#0f766e" />
            <text x="114" y="94" fill="#0f766e" fontSize="6.5" fontWeight="bold" textAnchor="middle">ALCOVE TUB</text>

            {/* Door on South West */}
            <line x1="22" y1="110" x2="52" y2="110" stroke={floorFill} strokeWidth="5" />
            <path d="M 22 110 A 30 30 0 0 1 52 80" fill="none" stroke="#0284c7" strokeDasharray="2,2" strokeWidth="1.2" />
            <line x1="22" y1="80" x2="52" y2="80" stroke="#0284c7" strokeWidth="1.8" />

            {/* Dimension */}
            <text x="125" y="46" fill="#475569" fontSize="7.5" fontWeight="bold">10' × 8'</text>
          </svg>
        )}

        {templateId === "bath-powder-room" && (
          <svg viewBox="0 0 180 120" className="w-full h-full max-h-28">
            {/* Room Floor Fill & Outer Walls */}
            <rect
              x="35"
              y="10"
              width="110"
              height="100"
              fill={floorFill}
              stroke="#0f172a"
              strokeWidth="3.5"
              rx="2"
            />

            {/* Compact 30" Vanity */}
            <rect x="38" y="14" width="34" height="20" fill={cabinetFill} stroke="#0f172a" strokeWidth="1.2" rx="1.5" />
            <ellipse cx="55" cy="24" rx="7" ry="5" fill="#ffffff" stroke="#0d9488" strokeWidth="1.2" />
            <text x="55" y="26" fill="#ffffff" fontSize="5.5" fontWeight="bold" textAnchor="middle">SINK</text>

            {/* Toilet */}
            <rect x="94" y="14" width="16" height="8" fill="#ffffff" stroke="#475569" strokeWidth="1" rx="1" />
            <ellipse cx="102" cy="28" rx="6" ry="8" fill="#ffffff" stroke="#475569" strokeWidth="1.2" />

            {/* Door swing */}
            <line x1="50" y1="110" x2="80" y2="110" stroke={floorFill} strokeWidth="5" />
            <path d="M 50 110 A 30 30 0 0 1 80 80" fill="none" stroke="#0284c7" strokeDasharray="2,2" strokeWidth="1.2" />
            <line x1="50" y1="80" x2="80" y2="80" stroke="#0284c7" strokeWidth="1.8" />

            {/* Dimension */}
            <text x="96" y="75" fill="#475569" fontSize="7.5" fontWeight="bold">7' × 5'</text>
          </svg>
        )}

        {/* Fallback layout if custom ID */}
        {!["kitchen-l-island", "kitchen-u-shape-chef", "kitchen-single-dining", "bath-master-suite", "bath-guest-full", "bath-powder-room"].includes(templateId) && (
          <div className="flex flex-col items-center justify-center text-slate-700 gap-1">
            <span className="text-xs font-bold uppercase tracking-wider">{category} Layout</span>
            <span className="text-[11px] text-slate-500">Architectural Plan</span>
          </div>
        )}
      </div>

      {/* Blueprint Watermark Tag */}
      <div className="absolute bottom-1 right-2 pointer-events-none">
        <span className="text-[8px] font-mono tracking-widest uppercase text-slate-400">
          PLAN 2D
        </span>
      </div>
    </div>
  );
};
