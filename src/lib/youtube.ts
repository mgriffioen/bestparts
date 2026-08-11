const VIDEO_ID_PATTERN = /^[a-zA-Z0-9_-]{11}$/;

const WATCH_HOSTS = new Set([
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
]);

function isVideoId(value: string | undefined): value is string {
  return value !== undefined && VIDEO_ID_PATTERN.test(value);
}

function parseUrl(raw: string): URL | null {
  for (const candidate of [raw, `https://${raw}`]) {
    try {
      return new URL(candidate);
    } catch {
      // Try the next form.
    }
  }
  return null;
}

/**
 * Extract YouTube video ID from various URL formats:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 *
 * Parses the URL rather than pattern-matching it: the previous
 * `watch\?(?:.*&)?v=` regex backtracked quadratically, so a long crafted
 * string reaching this from a request could burn seconds of CPU.
 */
export function extractYouTubeId(url: string): string | null {
  const parsed = parseUrl(url.trim());
  if (!parsed) return null;

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    return isVideoId(segments[0]) ? segments[0] : null;
  }

  if (!WATCH_HOSTS.has(host)) return null;

  if (segments[0] === "watch") {
    const id = parsed.searchParams.get("v") ?? undefined;
    return isVideoId(id) ? id : null;
  }

  if (segments[0] === "embed" || segments[0] === "shorts") {
    return isVideoId(segments[1]) ? segments[1] : null;
  }

  return null;
}

export interface MovieTitleCandidates {
  candidates: string[];
  year: number | null;
}

const YEAR_PATTERN = /[([](19\d{2}|20\d{2})[)\]]/;

/** YouTube caps video titles at 100 characters; anything beyond this is noise. */
const MAX_VIDEO_TITLE_LENGTH = 300;

function cleanCandidate(segment: string): string {
  return segment
    .replace(/[([][^)\]]*[)\]]?/g, " ")
    .replace(/\b(official\s+)?(trailer|teaser)\b/gi, " ")
    .replace(/\bmovie\s?clips?\b/gi, " ")
    .replace(/\bfull\s+(movie|scene)\b/gi, " ")
    .replace(/\b(hd|uhd|4k|8k|2160p|1080p|720p|60fps|remastered|blu-?ray)\b/gi, " ")
    .replace(/["“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Guess likely movie titles from a YouTube video title such as
 * "The Godfather (1972) - Baptism Scene | Movieclips".
 *
 * Returns cleaned candidates in order of confidence:
 * 1. The text preceding a release year, e.g. "Heat" in "Heat (1995) Bank Robbery Scene"
 * 2. Each separator-delimited segment, in order
 */
export function extractMovieTitleCandidates(
  videoTitle: string
): MovieTitleCandidates {
  const trimmed = videoTitle.trim().slice(0, MAX_VIDEO_TITLE_LENGTH);
  const candidates: string[] = [];
  let year: number | null = null;

  const segments = trimmed.split(/\s*\|\s*|\s+[-–—]\s+/);

  for (const segment of segments) {
    const yearMatch = segment.match(YEAR_PATTERN);
    if (yearMatch && year === null) {
      year = parseInt(yearMatch[1], 10);
      const beforeYear = cleanCandidate(
        segment.slice(0, yearMatch.index ?? 0)
      );
      if (beforeYear) candidates.push(beforeYear);
    }
  }

  for (const segment of segments) {
    const cleaned = cleanCandidate(segment);
    if (cleaned && !candidates.includes(cleaned)) {
      candidates.push(cleaned);
    }
  }

  return { candidates: candidates.slice(0, 3), year };
}

export function getThumbnailUrl(youtubeId: string): string {
  return `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function getEmbedUrl(youtubeId: string): string {
  return `https://www.youtube.com/embed/${youtubeId}`;
}
