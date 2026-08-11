import { NextRequest, NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/route-auth";
import { extractMovieTitleCandidates, extractYouTubeId } from "@/lib/youtube";

interface TmdbMovie {
  id: number;
  title: string;
  release_date?: string;
}

async function fetchYouTubeVideoTitle(
  youtubeId: string
): Promise<string | null> {
  try {
    const watchUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
    const res = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`
    );
    if (!res.ok) return null;

    const data = await res.json();
    return typeof data.title === "string" && data.title.trim()
      ? data.title.trim()
      : null;
  } catch {
    return null;
  }
}

async function searchTmdb(
  query: string,
  year: number | null
): Promise<TmdbMovie | null> {
  const params = new URLSearchParams({
    query,
    include_adult: "false",
    language: "en-US",
    page: "1",
  });
  if (year !== null) params.set("primary_release_year", String(year));

  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/search/movie?${params.toString()}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.TMDB_TOKEN}`,
          accept: "application/json",
        },
      }
    );
    if (!res.ok) return null;

    const data = await res.json();
    return (data.results ?? [])[0] ?? null;
  } catch {
    return null;
  }
}

async function findTmdbMovie(
  candidates: string[],
  year: number | null
): Promise<TmdbMovie | null> {
  for (const candidate of candidates) {
    const withYear = await searchTmdb(candidate, year);
    if (withYear) return withYear;

    if (year !== null) {
      const withoutYear = await searchTmdb(candidate, null);
      if (withoutYear) return withoutYear;
    }
  }
  return null;
}

async function fetchTmdbDirector(tmdbId: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/movie/${tmdbId}/credits`,
      {
        headers: {
          Authorization: `Bearer ${process.env.TMDB_TOKEN}`,
          accept: "application/json",
        },
      }
    );
    if (!res.ok) return null;

    const data = await res.json();
    const directorEntry = (data.crew ?? []).find(
      (person: { job: string }) => person.job === "Director"
    );
    return directorEntry?.name ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const currentUser = await requireApiSession(req);
  if (currentUser instanceof NextResponse) return currentUser;

  const url = req.nextUrl.searchParams.get("url") ?? "";
  const youtubeId = extractYouTubeId(url);
  if (!youtubeId) {
    return NextResponse.json(
      { error: "Not a valid YouTube URL." },
      { status: 400 }
    );
  }

  const videoTitle = await fetchYouTubeVideoTitle(youtubeId);
  if (!videoTitle) {
    return NextResponse.json({
      videoTitle: null,
      movieTitle: null,
      director: null,
      matched: false,
    });
  }

  const { candidates, year } = extractMovieTitleCandidates(videoTitle);
  if (candidates.length === 0) {
    return NextResponse.json({
      videoTitle,
      movieTitle: null,
      director: null,
      matched: false,
    });
  }

  const match = process.env.TMDB_TOKEN
    ? await findTmdbMovie(candidates, year)
    : null;
  if (!match) {
    return NextResponse.json({
      videoTitle,
      movieTitle: candidates[0],
      director: null,
      matched: false,
    });
  }

  const releaseYear = match.release_date ? match.release_date.slice(0, 4) : null;
  const movieTitle = releaseYear
    ? `${match.title} (${releaseYear})`
    : match.title;
  const director = await fetchTmdbDirector(match.id);

  return NextResponse.json({ videoTitle, movieTitle, director, matched: true });
}
