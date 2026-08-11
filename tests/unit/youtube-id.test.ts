import { describe, expect, it } from "vitest";
import { extractYouTubeId } from "@/lib/youtube";

const ID = "dQw4w9WgXcQ";

describe("extractYouTubeId", () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, ID],
    [`https://youtube.com/watch?v=${ID}`, ID],
    [`https://m.youtube.com/watch?v=${ID}`, ID],
    [`https://youtu.be/${ID}`, ID],
    [`https://www.youtube.com/embed/${ID}`, ID],
    [`https://www.youtube.com/shorts/${ID}`, ID],
    [`https://www.youtube.com/watch?v=${ID}&t=30s`, ID],
    [`https://www.youtube.com/watch?feature=share&v=${ID}`, ID],
    [`https://youtu.be/${ID}?t=30`, ID],
    [`www.youtube.com/watch?v=${ID}`, ID],
    [`  https://youtu.be/${ID}  `, ID],
    [`HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`, ID],
  ])("extracts the video ID from %s", (url, expected) => {
    expect(extractYouTubeId(url)).toBe(expected);
  });

  it.each([
    ["https://example.com/watch?v=dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?v=tooshort"],
    ["https://www.youtube.com/watch"],
    ["https://www.youtube.com/"],
    ["https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ"],
    ["not a url at all"],
    [""],
  ])("returns null for %s", (url) => {
    expect(extractYouTubeId(url)).toBeNull();
  });

  it("stays fast on the crafted input that caused quadratic backtracking", () => {
    const payload = "youtube.com/watch?" + "youtube.com/watch?a".repeat(20_000);

    const startedAt = performance.now();
    expect(extractYouTubeId(payload)).toBeNull();

    expect(performance.now() - startedAt).toBeLessThan(250);
  });
});
