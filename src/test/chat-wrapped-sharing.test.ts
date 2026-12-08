import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadImage, shareImage } from "@/lib/chat-wrapped-sharing";

describe("share card delivery", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

  function setup() {
    vi.useFakeTimers();
    const create = vi.fn(() => "blob:test");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.isConnected).toBe(true);
      expect(this.download).toBe("chat-wrapped.png");
    });
    return { file: new File(["png"], "chat-wrapped.png", { type: "image/png" }), create, revoke, click };
  }

  it("downloads when native sharing is unavailable", async () => {
    const { file, click } = setup();
    vi.stubGlobal("navigator", {});
    expect(await shareImage(file)).toBe("downloaded");
    expect(click).toHaveBeenCalledOnce();
  });

  it("opens native sharing with the image before yielding the click", async () => {
    const { file, click } = setup();
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { canShare: () => true, share });
    const result = shareImage(file);
    expect(share).toHaveBeenCalledWith({ files: [file], title: "Chat Wrapped" });
    expect(await result).toBe("shared");
    expect(click).not.toHaveBeenCalled();
  });

  it("falls back to download when native sharing is blocked", async () => {
    const { file, click } = setup();
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Blocked", "NotAllowedError")) });
    expect(await shareImage(file)).toBe("downloaded");
    expect(click).toHaveBeenCalledOnce();
  });

  it("does not download when the user cancels sharing", async () => {
    const { file, click } = setup();
    vi.stubGlobal("navigator", { canShare: () => true, share: vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError")) });
    expect(await shareImage(file)).toBe("cancelled");
    expect(click).not.toHaveBeenCalled();
  });

  it("keeps a downloaded image URL alive long enough to save", () => {
    const { file, revoke } = setup();
    downloadImage(file);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(revoke).toHaveBeenCalledWith("blob:test");
  });
});