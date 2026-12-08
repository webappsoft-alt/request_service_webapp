import { describe, expect, it } from "vitest";
import { decideImageCount, designOptionPrompt, isDesignGenerationRequest, resolveImageCount, toSingleDesignPrompt } from "@/modules/kitchen-rooms/lib/ai/image-count";

const c = (t: string) => resolveImageCount(t).count;

describe("resolveImageCount", () => {
  it("gives one image for singular requests", () => {
    expect(c("generate a modern door design")).toBe(1);
    expect(c("generate American style ceiling design")).toBe(1);
    expect(c("create a door with glass panels for the hallway")).toBe(1);
    expect(c("generate a 36 inch door with 2 panels")).toBe(1);
    expect(c("generate one window design")).toBe(1);
    expect(c("generate a stainless range hood")).toBe(1);
  });

  it("gives three images for plural requests without a number", () => {
    expect(c("generate door designs")).toBe(3);
    expect(c("generate some ceiling ideas")).toBe(3);
    expect(c("show me kitchen cabinet designs that match our theme")).toBe(3);
    expect(c("create different window options")).toBe(3);
    expect(c("generate doors for the living room")).toBe(3);
  });

  it("uses an explicit number, capped at four", () => {
    expect(c("generate 2 door designs")).toBe(2);
    expect(c("generate two ceiling designs")).toBe(2);
    expect(c("give me 4 options for the backsplash")).toBe(4);
    expect(c("generate 3 modern windows")).toBe(3);
    expect(c("create a couple of chandelier designs")).toBe(2);
    expect(c("generate 6 door designs")).toBe(4);
    expect(resolveImageCount("generate 10 door designs")).toMatchObject({ count: 4, source: "explicit", requested: 10 });
  });

  it("does not read measurements as counts", () => {
    expect(c('generate a 36" door')).toBe(1);
    expect(c("generate 36 inch doors")).toBe(3);
    expect(c("generate 3 drawer base cabinet")).toBe(1);
  });

  it("returns none for text that is not an image request", () => {
    expect(resolveImageCount("make it darker").source).not.toBe("explicit");
    expect(resolveImageCount("hello there").source).toBe("none");
  });
});

describe("decideImageCount", () => {
  it("edits are always one image", () => {
    expect(decideImageCount({ userText: "generate 3 door designs", isEdit: true }).count).toBe(1);
  });
  it("prefers the user's wording over the model count", () => {
    expect(decideImageCount({ userText: "generate a door design", modelCount: 3 }).count).toBe(1);
    expect(decideImageCount({ userText: "generate door designs", modelCount: 1 }).count).toBe(3);
  });
  it("falls back to the model count, capped", () => {
    expect(decideImageCount({ userText: "hello", modelCount: 7 }).count).toBe(4);
    expect(decideImageCount({ userText: "", modelCount: 2 }).count).toBe(2);
    expect(decideImageCount({}).count).toBe(1);
  });
});

describe("toSingleDesignPrompt", () => {
  it("rewrites multi-design wording to one design", () => {
    expect(toSingleDesignPrompt("generate 3 images for the kitchen island design")).toBe("generate one image for the kitchen island design");
    expect(toSingleDesignPrompt("3 modern door designs with glass")).toBe("one modern door design with glass");
    expect(toSingleDesignPrompt("show several different ceiling options side by side")).toBe("show one different ceiling option");
    expect(toSingleDesignPrompt("a couple of window ideas")).toBe("one window idea");
    expect(toSingleDesignPrompt("Three distinct kitchen island design concepts for a modern kitchen")).toBe("one distinct kitchen island design concept for a modern kitchen");
  });
  it("keeps measurements and single requests unchanged", () => {
    expect(toSingleDesignPrompt("a 36 inch walnut door with 3 panels")).toBe("a 36 inch walnut door with 3 panels");
    expect(toSingleDesignPrompt("pendant light with 2 bulbs")).toBe("pendant light with 2 bulbs");
  });
});

describe("designOptionPrompt", () => {
  it("puts a different direction first for each option and keeps one design", () => {
    const p = "Backsplash design options for a kitchen with white cabinets";
    const a = designOptionPrompt(p, 0);
    const b = designOptionPrompt(p, 1);
    expect(a.startsWith("Style direction: classic")).toBe(true);
    expect(b.startsWith("Style direction: bold")).toBe(true);
    expect(a).toContain("Backsplash design for a kitchen");
    expect(designOptionPrompt("x".repeat(2000), 2).length).toBe(1000);
  });
});

describe("isDesignGenerationRequest", () => {
  it("recognises requests for new design images", () => {
    for (const t of [
      "create some door designs",
      "generate door design",
      "generate 3 door designs",
      "create a door design",
      "design 2 kitchen islands",
      "generate an american style ceiling",
      "create some wall designs",
      "can you design a modern window",
      "make me a few countertop ideas",
      "render a white kitchen island",
    ]) expect(isDesignGenerationRequest(t), t).toBe(true);
  });

  it("ignores applying, browsing and room edits", () => {
    for (const t of [
      "apply option 2",
      "apply the second one to the door",
      "show me door designs",
      "add a base cabinet",
      "make the cabinets white",
      "remove the island",
      "save this design",
      "open the ceiling catalog",
      "",
    ]) expect(isDesignGenerationRequest(t), t).toBe(false);
  });
});

describe("isDesignGenerationRequest: paintings and wall art", () => {
  it("treats new artwork as new design images", () => {
    for (const t of [
      "create some painting designs",
      "create some paintings",
      "create 3 paintings",
      "make two abstract paintings for the dining wall",
      "generate a painting for the kitchen",
      "design some paintings",
      "make some wall art",
      "give me a few canvas prints",
      "can you create a modern artwork",
      "create some painting designs for the wall",
    ]) expect(isDesignGenerationRequest(t), t).toBe(true);
  });

  it("keeps showing, adding and editing existing paintings as before", () => {
    for (const t of [
      "show me paintings",
      "show paintings",
      "add a painting on the north wall",
      "hang two paintings on the south wall",
      "put a painting next to the window",
      "make the painting bigger",
      "make this painting smaller",
      "make it a painting",
      "remove the painting",
    ]) expect(isDesignGenerationRequest(t), t).toBe(false);
  });
});
