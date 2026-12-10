import { afterEach, describe, expect, it, vi } from "vitest";

import { API_BASE_URL, apiFetchBlob, tokenStorage } from "@/lib/api/client";

afterEach(() => {
  tokenStorage.clear();
  vi.unstubAllGlobals();
});

describe("apiFetchBlob", () => {
  it("sends the stored bearer token when fetching an upload", async () => {
    tokenStorage.set("test-token");
    const imageBlob = new Blob(["image data"], { type: "image/png" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: vi.fn().mockResolvedValue(imageBlob),
    });
    vi.stubGlobal("fetch", fetchMock);

    const blob = await apiFetchBlob("/uploads/claim/image.png");

    expect(fetchMock).toHaveBeenCalledWith(`${API_BASE_URL}/uploads/claim/image.png`, {
      headers: { Accept: "*/*", Authorization: "Bearer test-token" },
    });
    expect(blob).toBe(imageBlob);
  });
});
