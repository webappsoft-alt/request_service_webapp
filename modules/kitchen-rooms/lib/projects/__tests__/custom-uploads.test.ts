import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  UPLOAD_ITEM_TYPES,
  doesUploadMatchCategory,
} from "@/modules/kitchen-rooms/lib/projects/custom-upload-types";
import { saveProjectGeneratedPreview } from "@/modules/kitchen-rooms/lib/projects/project-material-storage";

const imagesEditMock = vi.fn();
const imagesGenerateMock = vi.fn();
const chatCreateMock = vi.fn();


describe("Custom Upload Types & Category Matching", () => {
  it("includes standard studio item types plus Other", () => {
    const values = UPLOAD_ITEM_TYPES.map((t) => t.value);
    expect(values).toContain("Countertop");
    expect(values).toContain("Base cabinet");
    expect(values).toContain("Wall cabinet");
    expect(values).toContain("Sink");
    expect(values).toContain("Faucet");
    expect(values).toContain("Tile");
    expect(values).toContain("Other");
  });

  describe("AI-generated image persistence", () => {
    it("persists the Firebase URL instead of the temporary image data URL", async () => {
      const firebaseUrl =
        "https://storage.googleapis.com/test-bucket/kitchen/ai-generated/image.png";
      const previews = await saveProjectGeneratedPreview(
        `firebase-preview-${Date.now()}`,
        {
          id: "generated-image",
          imageDataUrl: "data:image/png;base64,AAAA",
          imageUrl: firebaseUrl,
          imageStoragePath:
            "kitchen/ai-generated/00000000-0000-4000-8000-000000000001.png",
          viewMode: "chat",
          notes: "Generated image",
          itemTypes: ["Furniture"],
          uploadIds: [],
          createdAt: new Date().toISOString(),
        },
      );

      expect(previews[0].imageDataUrl).toBe(firebaseUrl);
      expect(previews[0].imageStoragePath).toContain("kitchen/ai-generated/");
    });
  });

  it("matches uploaded items strictly to their matching category lists and sub-tabs", () => {
    const countertop = { itemType: "Countertop", typeKey: "Countertop" };
    expect(doesUploadMatchCategory(countertop, "countertops")).toBe(true);
    expect(doesUploadMatchCategory(countertop, "all_items", "countertops")).toBe(true);
    expect(doesUploadMatchCategory(countertop, "all_items")).toBe(false);
    expect(doesUploadMatchCategory(countertop, "cabinets", "base")).toBe(false);
    expect(doesUploadMatchCategory(countertop, "cabinets", "wall")).toBe(false);
    expect(doesUploadMatchCategory(countertop, "bathroom")).toBe(false);
    expect(doesUploadMatchCategory(countertop, "appliances")).toBe(false);

    const wallCab = { itemType: "Wall cabinet", typeKey: "Wall cabinet" };
    expect(doesUploadMatchCategory(wallCab, "cabinets", "wall")).toBe(true);
    expect(doesUploadMatchCategory(wallCab, "cabinets", "base")).toBe(false);
    expect(doesUploadMatchCategory(wallCab, "bathroom")).toBe(false);

    const vanity = { itemType: "Vanity", typeKey: "Vanity" };
    expect(doesUploadMatchCategory(vanity, "bathroom")).toBe(true);
    expect(doesUploadMatchCategory(vanity, "cabinets", "base")).toBe(false);

    const customQuartz = { itemType: "Waterfall Quartz Slab", typeKey: "Other" };
    expect(doesUploadMatchCategory(customQuartz, "countertops")).toBe(true);
    expect(doesUploadMatchCategory(customQuartz, "all_items", "countertops")).toBe(true);
    expect(doesUploadMatchCategory(customQuartz, "bathroom")).toBe(false);
  });
});

describe("Custom Surface Enhancement & 3D Ceiling Structure Analyzer", () => {
  const prevApiKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    process.env.OPENAI_API_KEY = "test-key";
    imagesEditMock.mockReset();
    chatCreateMock.mockReset();
  });

  afterEach(() => {
    process.env.OPENAI_API_KEY = prevApiKey;
  });

  it("detects coffered grid and tray cove blueprints from pixel structure", async () => {
    const { analyzeCeilingPixels } = await import("@/modules/kitchen-rooms/lib/3d/custom-surface-model");
    const w = 32;
    const h = 32;

    // 1. Coffered 3x3 dark beam grid on bright plaster deck
    const cofferPx = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const onBeam = x % 10 === 0 || y % 10 === 0;
        const v = onBeam ? 95 : 245;
        cofferPx[i] = v;
        cofferPx[i + 1] = v;
        cofferPx[i + 2] = v;
        cofferPx[i + 3] = 255;
      }
    }
    const cofferSpec = analyzeCeilingPixels(cofferPx, w, h);
    expect(cofferSpec.style).toBe("coffered_grid");
    expect(cofferSpec.hasPerimeterSoffit).toBe(true);

    // 2. Warm glowing perimeter tray cove ceiling
    const trayPx = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const isBorder = x < 4 || x >= w - 4 || y < 4 || y >= h - 4;
        trayPx[i] = isBorder ? 245 : 195;
        trayPx[i + 1] = isBorder ? 215 : 195;
        trayPx[i + 2] = isBorder ? 140 : 195;
        trayPx[i + 3] = 255;
      }
    }
    const traySpec = analyzeCeilingPixels(trayPx, w, h);
    expect(traySpec.style).toBe("tray_cove");
    expect(traySpec.hasWarmCove).toBe(true);
  });

  it("keeps exterior roofCapMesh solid default white and applies displaced FrontSide PBR geometry only inside", async () => {
    const THREE = await import("three");
    const { buildCustomCeilingModel3D } = await import("@/modules/kitchen-rooms/lib/3d/custom-surface-model");

    const ceilingGroup = new THREE.Group();
    const customTex = new THREE.Texture();
    const normalTex = new THREE.Texture();
    const displacementTex = new THREE.Texture();
    const emissiveTex = new THREE.Texture();
    const roughnessTex = new THREE.Texture();

    buildCustomCeilingModel3D({
      ceilingGroup,
      roomW: 168,
      roomL: 144,
      roomH: 108,
      outerCeilW: 179,
      outerCeilL: 155,
      customTex,
      normalTex,
      displacementTex,
      emissiveTex,
      roughnessTex,
      lensWarmMat: new THREE.MeshStandardMaterial(),
      trimMat: new THREE.MeshStandardMaterial(),
      brassLampMat: new THREE.MeshStandardMaterial(),
    });

    const roofCap = ceilingGroup.getObjectByName("roofCapMesh") as InstanceType<typeof THREE.Mesh>;
    expect(roofCap).toBeDefined();
    const roofMat = roofCap.material as InstanceType<typeof THREE.MeshStandardMaterial>;
    expect(roofMat.map).toBeNull();
    expect(roofMat.color.getHexString()).toBe("fafbfc");

    const ceilMesh = ceilingGroup.getObjectByName("ceilMesh") as InstanceType<typeof THREE.Mesh>;
    expect(ceilMesh).toBeDefined();
    expect(ceilMesh.castShadow).toBe(false);
    expect(ceilMesh.receiveShadow).toBe(false);
    const ceilGeoParams = (ceilMesh.geometry as InstanceType<typeof THREE.PlaneGeometry>).parameters;
    expect(ceilGeoParams.width).toBe(168);
    expect(ceilGeoParams.height).toBe(144);
    const ceilMat = ceilMesh.material as InstanceType<typeof THREE.MeshStandardMaterial>;
    expect(ceilMat.side).toBe(THREE.FrontSide);
    expect(ceilMat.map).toBe(customTex);
    expect(ceilMat.normalMap).toBe(normalTex);
    expect(ceilMat.displacementMap).toBe(displacementTex);
    expect(ceilMat.emissiveMap).toBe(emissiveTex);
    expect(ceilMat.displacementScale).toBeGreaterThan(1.5);
  });

  it("converts uploaded image files into valid base64 data URLs for AI chat editing", async () => {
    const { fileToImageDataUrl } = await import("@/modules/kitchen-rooms/lib/projects/project-material-storage");
    const sampleBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const pngFile = new File([sampleBytes], "ceiling.png", { type: "image/png" });
    const unknownMimeFile = new File([sampleBytes], "raw-upload.bin", { type: "" });

    const pngUrl = await fileToImageDataUrl(pngFile);
    const repairedUrl = await fileToImageDataUrl(unknownMimeFile);

    expect(pngUrl).toMatch(/^data:image\/png;base64,/);
    expect(repairedUrl).toMatch(/^data:image\/png;base64,/);
  });

  it("retains generated and upload-prompted chat images across closes and metadata updates", async () => {
    const {
      saveProjectGeneratedPreview,
      loadProjectChatImages,
      getCachedProjectChatImages,
      patchProjectChatImageMeta,
    } = await import("@/modules/kitchen-rooms/lib/projects/project-material-storage");

    const projectId = `test-chat-img-${Date.now()}`;
    await saveProjectGeneratedPreview(projectId, {
      id: "upload-edit-1",
      imageDataUrl: "data:image/png;base64,AAAA",
      viewMode: "chat",
      notes: "Ceiling: Warm Walnut",
      itemTypes: ["Ceiling"],
      uploadIds: ["u-1"],
      createdAt: "2026-12-04T10:00:00.000Z",
      title: "Warm Walnut",
      prompt: "",
      assistantText: 'Loaded "Warm Walnut" from Uploads.',
    });

    await saveProjectGeneratedPreview(projectId, {
      id: "gen-2",
      imageDataUrl: "data:image/png;base64,BBBB",
      viewMode: "chat",
      notes: "Updated Walnut Ceiling: add recessed LEDs",
      itemTypes: ["Ceiling"],
      uploadIds: [],
      createdAt: "2026-12-04T10:01:00.000Z",
      title: "Updated Walnut Ceiling",
      prompt: "add recessed LEDs",
      isEdit: true,
    });

    await patchProjectChatImageMeta(projectId, "gen-2", {
      savedUploadId: "ai-gen-2",
      appliedTarget: "Ceiling",
    });

    const cached = getCachedProjectChatImages(projectId);
    const loaded = await loadProjectChatImages(projectId);

    expect(cached).toHaveLength(2);
    expect(loaded).toHaveLength(2);
    expect(loaded[0].id).toBe("upload-edit-1");
    expect(loaded[1]).toEqual(
      expect.objectContaining({
        id: "gen-2",
        savedUploadId: "ai-gen-2",
        appliedTarget: "Ceiling",
        isEdit: true,
      }),
    );
  });
});
