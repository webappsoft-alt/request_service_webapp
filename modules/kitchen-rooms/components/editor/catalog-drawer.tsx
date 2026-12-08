"use client";

import React, { useState } from "react";
import { CATALOG_ITEMS, CatalogItem } from "@/modules/kitchen-rooms/types/catalog";
import { ObjectCategory } from "@/modules/kitchen-rooms/types/design";
import { Search, Plus, Layers, Square, Columns, Flame, Droplet, Box, Sparkles, X, ChevronLeft } from "lucide-react";
import { Input } from "@/modules/kitchen-rooms/components/ui/input";
import { Button } from "@/modules/kitchen-rooms/components/ui/button";
import { Badge } from "@/modules/kitchen-rooms/components/ui/badge";
import { formatCurrency } from "@/modules/kitchen-rooms/lib/utils";

interface CatalogDrawerProps {
  onAddObject: (item: CatalogItem) => void;
  onClose?: () => void;
}

export function CatalogDrawer({ onAddObject, onClose }: CatalogDrawerProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const categories = [
    { id: "all", label: "All Items" },
    { id: "base_cabinet", label: "Base Cabinets" },
    { id: "wall_cabinet", label: "Wall Cabinets" },
    { id: "tall_cabinet", label: "Tall & Islands" },
    { id: "appliance", label: "Appliances" },
    { id: "sink_faucet", label: "Plumbing" },
    { id: "vanity", label: "Bathroom" },
  ];

  const filteredItems = CATALOG_ITEMS.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory =
      activeCategory === "all" ||
      item.category === activeCategory ||
      (activeCategory === "tall_cabinet" && item.category === "island_cabinet");
    return matchesSearch && matchesCategory;
  });

  const getCategoryIcon = (cat: ObjectCategory) => {
    switch (cat) {
      case "base_cabinet":
        return <Square className="h-4 w-4 text-[#003f7d]" />;
      case "wall_cabinet":
        return <Layers className="h-4 w-4 text-[#003f7d]" />;
      case "tall_cabinet":
      case "island_cabinet":
        return <Columns className="h-4 w-4 text-[#003f7d]" />;
      case "appliance":
        return <Flame className="h-4 w-4 text-orange-600" />;
      case "sink_faucet":
        return <Droplet className="h-4 w-4 text-cyan-600" />;
      default:
        return <Box className="h-4 w-4 text-[#003f7d]" />;
    }
  };

  return (
    <div className="flex flex-col h-full bg-card border border-[#969FAB] rounded-xl shadow-xs overflow-hidden">
      {/* Header & Search */}
      <div className="p-3.5 border-b border-[#border-soft] space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-semibold text-[#003f7d] flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              Product Catalog
            </h3>
            <Badge variant="outline" className="text-[10px] text-muted-foreground">
              {filteredItems.length}
            </Badge>
          </div>

          {onClose && (
            <Button
              size="icon"
              variant="ghost"
              onClick={onClose}
              className="h-7 w-7 text-muted-foreground hover:text-[#003f7d]"
              title="Close catalog sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Search cabinets, appliances..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-8 h-8 text-xs rounded-lg"
          />
        </div>

        {/* Category Pills */}
        <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeCategory === cat.id
                  ? "bg-[#003f7d] text-white shadow-xs"
                  : "bg-muted text-muted-foreground hover:bg-[#eef3f9] hover:text-[#003f7d]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Items Grid */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className="group p-3 rounded-lg border border-[#border-soft] hover:border-[#003f7d] bg-background hover:bg-[#f6f9fc] transition-all flex items-center justify-between gap-3 shadow-2xs"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="p-2 rounded-md bg-[#eef3f9] shrink-0 mt-0.5">
                {getCategoryIcon(item.category)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-foreground truncate">
                    {item.name}
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {item.sku}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                  {item.defaultDimensions.width}"W × {item.defaultDimensions.height}"H × {item.defaultDimensions.depth}"D
                </div>
                <div className="text-xs font-semibold text-[#003f7d] mt-1">
                  {formatCurrency(item.price)}
                </div>
              </div>
            </div>

            <Button
              size="sm"
              variant="outline"
              onClick={() => onAddObject(item)}
              className="h-7 px-2.5 text-xs text-[#003f7d] border-[#003f7d] hover:bg-[#003f7d] hover:text-white shrink-0"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add
            </Button>
          </div>
        ))}

        {filteredItems.length === 0 && (
          <div className="text-center py-8 text-xs text-muted-foreground">
            No products match your search.
          </div>
        )}
      </div>
    </div>
  );
}
