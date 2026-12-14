import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectApi } from "@/modules/kitchen-rooms/lib/api/project-api";

function apiResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function message(id: string, createdAt: string) {
  return {
    id,
    projectId: "conversation-cache-test",
    sessionId: "voice-session",
    role: "user" as const,
    content: id,
    createdAt,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Project conversation preload cache", () => {
  it("loads project assets from the backend and exposes their Firebase storage path", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      apiResponse({
        success: true,
        data: {
          projectId: "asset-project",
          assets: [
            {
              id: "asset-1",
              projectId: "asset-project",
              imageUrl: "https://storage.googleapis.com/bucket/kitchen/a.png",
              storagePath: "kitchen/ai-generated/a.png",
              itemType: "Furniture",
              title: "Oak chair",
              prompt: "Oak chair",
              roomType: "kitchen",
              isEdit: false,
              createdAt: "2026-12-14T10:00:00.000Z",
            },
          ],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const assets = await ProjectApi.getProjectAssets("asset-project");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain(
      "/projects/asset-project/assets",
    );
    expect(assets[0]).toEqual(
      expect.objectContaining({
        id: "asset-1",
        imageStoragePath: "kitchen/ai-generated/a.png",
      }),
    );
  });

  it("deduplicates page preload and assistant-open requests", async () => {
    const projectId = "conversation-cache-preload-test";
    const messages = [
      message("oldest", "2026-01-01T10:00:00.000Z"),
      message("middle", "2026-01-01T10:01:00.000Z"),
      message("newest", "2026-01-01T10:02:00.000Z"),
    ];
    const fetchMock = vi.fn().mockResolvedValue(
      apiResponse({
        success: true,
        message: "ok",
        data: { projectId, count: messages.length, messages },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const [pageLoad, assistantOpen] = await Promise.all([
      ProjectApi.getProjectConversation(projectId, 100),
      ProjectApi.getProjectConversation(projectId, 30),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(pageLoad.data?.messages.map((entry) => entry.id)).toEqual([
      "oldest",
      "middle",
      "newest",
    ]);
    expect(assistantOpen.data?.messages.map((entry) => entry.id)).toEqual([
      "oldest",
      "middle",
      "newest",
    ]);
    expect(
      ProjectApi.getCachedProjectConversation(projectId)?.data?.messages,
    ).toHaveLength(3);
  });

  it("adds newly recorded turns to the preloaded history", async () => {
    const projectId = "conversation-cache-record-test";
    const original = message("existing", "2026-01-01T10:00:00.000Z");
    const added = {
      ...message("added", "2026-01-01T10:01:00.000Z"),
      role: "assistant" as const,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        apiResponse({
          success: true,
          message: "ok",
          data: { projectId, count: 1, messages: [original] },
        }),
      )
      .mockResolvedValueOnce(apiResponse({ success: true, data: added }, 201));
    vi.stubGlobal("fetch", fetchMock);

    await ProjectApi.getProjectConversation(projectId, 100);
    await ProjectApi.recordMessageTurn(projectId, {
      sessionId: added.sessionId,
      role: added.role,
      content: added.content,
    });

    expect(
      ProjectApi.getCachedProjectConversation(projectId)?.data?.messages.map(
        (entry) => entry.id,
      ),
    ).toEqual(["existing", "added"]);
  });
});
