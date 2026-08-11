import { describe, expect, it } from "vitest";
import { extractMovieTitleCandidates } from "@/lib/youtube";

describe("extractMovieTitleCandidates", () => {
  it("extracts the title and year from a Movieclips-style video title", () => {
    const result = extractMovieTitleCandidates(
      "The Godfather (1972) - Baptism Scene | Movieclips"
    );

    expect(result.year).toBe(1972);
    expect(result.candidates[0]).toBe("The Godfather");
  });

  it("prefers the text before the year even without separators", () => {
    const result = extractMovieTitleCandidates(
      "Heat (1995) Bank Robbery Shootout Scene 4K HD"
    );

    expect(result.year).toBe(1995);
    expect(result.candidates[0]).toBe("Heat");
  });

  it("finds the movie title when it comes after the scene name", () => {
    const result = extractMovieTitleCandidates(
      "Coin Toss Scene - No Country for Old Men (2007)"
    );

    expect(result.year).toBe(2007);
    expect(result.candidates[0]).toBe("No Country for Old Men");
  });

  it("falls back to segments when there is no year", () => {
    const result = extractMovieTitleCandidates(
      "The Dark Knight — Joker Interrogation Scene HD"
    );

    expect(result.year).toBeNull();
    expect(result.candidates[0]).toBe("The Dark Knight");
    expect(result.candidates[1]).toBe("Joker Interrogation Scene");
  });

  it("strips trailer and quality noise from candidates", () => {
    const result = extractMovieTitleCandidates(
      "Inception (2010) Official Trailer [HD]"
    );

    expect(result.year).toBe(2010);
    expect(result.candidates[0]).toBe("Inception");
  });

  it("returns no candidates for an empty title", () => {
    const result = extractMovieTitleCandidates("   ");

    expect(result.candidates).toEqual([]);
    expect(result.year).toBeNull();
  });

  it("caps the number of candidates at three", () => {
    const result = extractMovieTitleCandidates(
      "One | Two | Three | Four | Five"
    );

    expect(result.candidates).toHaveLength(3);
  });
});
