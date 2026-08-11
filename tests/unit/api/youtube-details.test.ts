import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireApiSession: vi.fn(),
}));

vi.mock("@/lib/auth/route-auth", () => ({
  requireApiSession: mocks.requireApiSession,
}));

import { GET } from "@/app/api/youtube/details/route";

const originalTmdbToken = process.env.TMDB_TOKEN;

function createRequest(url: string): NextRequest {
  return new NextRequest(
    `http://localhost/api/youtube/details?url=${encodeURIComponent(url)}`
  );
}

function jsonResponse(body: unknown, ok = true): Response {
  return {
    ok,
    json: async () => body,
  } as Response;
}

describe("GET /api/youtube/details", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    process.env.TMDB_TOKEN = "test-token";
    mocks.requireApiSession.mockResolvedValue({ id: "user_123" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env.TMDB_TOKEN = originalTmdbToken;
  });

  it("rejects URLs without a valid YouTube video ID", async () => {
    const response = await GET(createRequest("https://example.com/notyoutube"));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "Not a valid YouTube URL.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns the matched movie title and director", async () => {
    fetchMock.mockImplementation(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("youtube.com/oembed")) {
        return jsonResponse({
          title: "The Godfather (1972) - Baptism Scene | Movieclips",
        });
      }
      if (url.includes("api.themoviedb.org/3/search/movie")) {
        return jsonResponse({
          results: [
            { id: 238, title: "The Godfather", release_date: "1972-03-14" },
          ],
        });
      }
      if (url.includes("api.themoviedb.org/3/movie/238/credits")) {
        return jsonResponse({
          crew: [{ job: "Director", name: "Francis Ford Coppola" }],
        });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const response = await GET(
      createRequest("https://www.youtube.com/watch?v=aWlkbGVzc2lk")
    );

    await expect(response.json()).resolves.toEqual({
      videoTitle: "The Godfather (1972) - Baptism Scene | Movieclips",
      movieTitle: "The Godfather (1972)",
      director: "Francis Ford Coppola",
      matched: true,
    });
  });

  it("falls back to the parsed candidate when TMDB has no match", async () => {
    fetchMock.mockImplementation(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("youtube.com/oembed")) {
        return jsonResponse({ title: "Obscure Film (1999) - Some Scene" });
      }
      if (url.includes("api.themoviedb.org/3/search/movie")) {
        return jsonResponse({ results: [] });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const response = await GET(
      createRequest("https://youtu.be/aWlkbGVzc2lk")
    );

    await expect(response.json()).resolves.toEqual({
      videoTitle: "Obscure Film (1999) - Some Scene",
      movieTitle: "Obscure Film",
      director: null,
      matched: false,
    });
  });

  it("returns empty details when the oEmbed lookup fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false));

    const response = await GET(
      createRequest("https://www.youtube.com/watch?v=aWlkbGVzc2lk")
    );

    await expect(response.json()).resolves.toEqual({
      videoTitle: null,
      movieTitle: null,
      director: null,
      matched: false,
    });
  });

  it("skips TMDB when no token is configured", async () => {
    delete process.env.TMDB_TOKEN;
    fetchMock.mockImplementation(async (input: string | URL) => {
      const url = String(input);
      if (url.includes("youtube.com/oembed")) {
        return jsonResponse({ title: "Heat (1995) Bank Robbery Scene" });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });

    const response = await GET(
      createRequest("https://www.youtube.com/watch?v=aWlkbGVzc2lk")
    );

    await expect(response.json()).resolves.toEqual({
      videoTitle: "Heat (1995) Bank Robbery Scene",
      movieTitle: "Heat",
      director: null,
      matched: false,
    });
  });
});
