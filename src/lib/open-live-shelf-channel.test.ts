import { afterEach, describe, expect, it, vi } from "vitest";
import type { LiveStream } from "@/lib/xtream-types";
import type { LiveShelfMeta } from "@/lib/live-category-shelf";
import { usePlayer } from "@/store/player";
import { openLiveShelfChannel } from "./open-live-shelf-channel";

const creds = {
  server: "https://example.com",
  username: "u",
  password: "p",
};

function stubStream(id: number, name = `Ch ${id}`): LiveStream {
  return {
    num: id,
    name,
    stream_type: "live",
    stream_id: id,
    stream_icon: "",
    added: "",
    category_id: "10",
    tv_archive: 0,
  };
}

describe("openLiveShelfChannel", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    usePlayer.getState().close();
  });

  it("starts playback and does not reject when category channels return 502", async () => {
    vi.stubGlobal("window", { location: { origin: "https://test.example" } });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ error: "Could not load channels for this category." }),
      })
    );

    const stream = stubStream(101);
    const shelf: LiveShelfMeta = {
      id: "10",
      title: "News",
      preview: [stream, stubStream(102)],
      total: 2,
    };

    expect(() => openLiveShelfChannel(creds, stream, shelf)).not.toThrow();

    expect(usePlayer.getState().open).toBe(true);
    expect(usePlayer.getState().current?.id).toBe(101);

    // Flush the fire-and-forget upgrade; rejection must be swallowed.
    await vi.waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(usePlayer.getState().open).toBe(true);
    expect(usePlayer.getState().current?.id).toBe(101);
  });
});
