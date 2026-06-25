"use client";

import { useState } from "react";
import VideoModal from "./VideoModal";

interface RandomVideo {
  id: number;
  youtubeId: string;
  movieTitle: string;
  director: string | null;
  sceneTitle: string;
}

export default function PlayRandomVideoButton({
  className,
}: {
  className?: string;
}) {
  const [video, setVideo] = useState<RandomVideo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setError(null);
    setLoading(true);

    try {
      const response = await fetch("/api/videos/random", {
        cache: "no-store",
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setError(
          payload?.error ?? "Couldn't pick a random scene. Please try again."
        );
        return;
      }

      const data = (await response.json()) as RandomVideo;
      setVideo(data);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={
          className ??
          "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-yellow-400 px-4 py-3 text-sm font-semibold text-neutral-950 transition-colors hover:bg-yellow-300 disabled:opacity-60 sm:min-h-0 sm:rounded-lg sm:py-2"
        }
      >
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          className="h-4 w-4"
          aria-hidden="true"
        >
          <path d="M8 5v14l11-7z" />
        </svg>
        {loading ? "Finding a scene…" : "Play a random scene"}
      </button>

      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}

      {video && (
        <VideoModal
          id={video.id}
          youtubeId={video.youtubeId}
          movieTitle={video.movieTitle}
          director={video.director}
          sceneTitle={video.sceneTitle}
          onClose={() => setVideo(null)}
        />
      )}
    </>
  );
}
