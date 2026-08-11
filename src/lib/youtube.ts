/**
 * Extract YouTube video ID from various URL formats:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 */
export function extractYouTubeId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export interface MovieTitleCandidates {
  candidates: string[];
  year: number | null;
}

const YEAR_PATTERN = /[([](19\d{2}|20\d{2})[)\]]/;

function cleanCandidate(segment: string): string {
  return segment
    .replace(/\s*[([][^)\]]*[)\]]?/g, " ")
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
  const trimmed = videoTitle.trim();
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
