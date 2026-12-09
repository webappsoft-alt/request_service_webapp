import { describe, it, expect } from "vitest";
import { validateToolArgs, safeValidateToolArgs, ToolArgSchemas } from "@/modules/kitchen-rooms/lib/ai/tools/schemas";

describe("Luma AI Zod Tool Schemas", () => {
  it("validates apply_kitchen_layout enums", () => {
    expect(validateToolArgs("apply_kitchen_layout", { layoutType: "l_shape" }).success).toBe(true);
    expect(validateToolArgs("apply_kitchen_layout", { layoutType: "pentagon" }).success).toBe(false);
  });

  it("validates create_or_resize_room bounds", () => {
    expect(
      validateToolArgs("create_or_resize_room", { widthInches: 168, lengthInches: 144 }).success
    ).toBe(true);
    // Out of architectural bounds (< 60 inches or > 720 inches)
    expect(validateToolArgs("create_or_resize_room", { widthInches: 10 }).success).toBe(false);
    expect(validateToolArgs("create_or_resize_room", { lengthInches: 999 }).success).toBe(false);
  });

  it("validates apply_materials_palette floor, wall, and ceiling presets", () => {
    const ok = validateToolArgs("apply_materials_palette", {
      wallDesign: "subway_tile",
      targetWall: "north",
      floorMaterial: "herringbone",
      ceilingDesign: "coffered_beams",
      colorHex: "#F8FAFC",
    });
    expect(ok.success).toBe(true);

    const badHex = validateToolArgs("apply_materials_palette", {
      colorHex: "not-a-color",
    });
    expect(badHex.success).toBe(false);

    const badCeiling = validateToolArgs("apply_materials_palette", {
      ceilingDesign: "disco_mirror",
    });
    expect(badCeiling.success).toBe(false);
  });

  it("validates show_catalog_shelf categories including ceiling", () => {
    expect(validateToolArgs("show_catalog_shelf", { category: "ceiling" }).success).toBe(true);
    expect(validateToolArgs("show_catalog_shelf", { category: "flooring" }).success).toBe(true);
    expect(validateToolArgs("show_catalog_shelf", { category: "cars" }).success).toBe(false);
  });

  it("preserves extra LLM keys in safeValidateToolArgs while enforcing valid fields", () => {
    const res = safeValidateToolArgs("move_object", {
      targetName: "Base Cabinet 36",
      wall: "south",
      confidence: 0.98,
    });
    expect(res.success).toBe(true);
  });

  it("registers schemas for all core tools", () => {
    expect(Object.keys(ToolArgSchemas)).toContain("navigate_studio_tab");
    expect(Object.keys(ToolArgSchemas)).toContain("toggle_wall");
    expect(Object.keys(ToolArgSchemas)).toContain("select_object");
    expect(Object.keys(ToolArgSchemas)).toContain("set_3d_camera");
    expect(Object.keys(ToolArgSchemas)).toContain("generate_design_image");
    expect(Object.keys(ToolArgSchemas)).toContain("apply_generated_image");
  });

  it("validates generate_design_image and apply_generated_image schemas", () => {
    expect(
      validateToolArgs("generate_design_image", {
        prompt: "American coffered ceiling design with warm recessed beams",
        itemType: "Ceiling",
        title: "American Coffered Ceiling",
        editPrevious: false,
      }).success,
    ).toBe(true);
    expect(validateToolArgs("generate_design_image", { prompt: "" }).success).toBe(false);
      expect(
        validateToolArgs("generate_design_image", {
          prompt: "Generate separate cabinet and appliance designs.",
          items: [
            {
              prompt: "Generate two wall cabinet designs.",
              itemType: "Wall cabinet",
              count: 2,
            },
            {
              prompt: "Generate two oven designs.",
              itemType: "Appliance",
              count: 2,
            },
          ],
        }).success,
      ).toBe(true);
      expect(
        validateToolArgs("generate_design_image", {
          prompt: "Generate designs.",
          items: [
            { prompt: "Wall cabinet", itemType: "Wall cabinet", count: 11 },
          ],
        }).success,
      ).toBe(false);

    expect(
      validateToolArgs("apply_generated_image", {
        target: "ceiling",
        saveToUploads: true,
      }).success,
    ).toBe(true);
    expect(
      validateToolArgs("apply_generated_image", { target: "roof_tiles" }).success,
    ).toBe(false);
  });

  it("validates set_3d_camera positions, height bounds, and presets", () => {
    expect(
      validateToolArgs("set_3d_camera", {
        position: "north_east",
        vantage: "inside",
        heightFeet: 6,
      }).success
    ).toBe(true);
    expect(validateToolArgs("set_3d_camera", { heightInches: 500 }).success).toBe(false);
    expect(validateToolArgs("set_3d_camera", { position: "orbit_mars" }).success).toBe(false);
  });
});

