import { cookies } from "next/headers";
import { db } from "@/lib/db";
import HomeBrowseToolbar from "@/components/HomeBrowseToolbar";
import HomeEmptyState from "@/components/HomeEmptyState";
import PlayRandomVideoButton from "@/components/PlayRandomVideoButton";
import VideoCard from "@/components/VideoCard";
import { getCurrentUser } from "@/lib/auth/current-user";
import { UPVOTE_COOLDOWN_MS } from "@/lib/votes/persist";
import {
  listHomeVideos,
  normalizeHomeSort,
  normalizeTitleQuery,
} from "@/lib/videos/list-home-videos";
import {
  ANONYMOUS_VOTER_COOKIE_NAME,
  hashAnonymousVoterId,
  tryReadAnonymousVoterCookie,
} from "@/lib/votes/voter-cookie";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; title?: string }>;
}) {
  const resolvedSearchParams = await searchParams;
  const sort = normalizeHomeSort(resolvedSearchParams.sort);
  const titleQuery = normalizeTitleQuery(resolvedSearchParams.title);
  const clearSearchHref = sort === "votes" ? "/?sort=votes" : "/";
  const cookieStore = await cookies();
  const currentUser = await getCurrentUser();
  const videos = await listHomeVideos(db, {
    sort,
    titleQuery,
  });
  const nextEligibleUpvoteAtByVideoId = await getNextEligibleUpvoteAtByVideoId(
    cookieStore,
    videos.map((video) => video.id)
  );

  return (
    <div>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-black text-white">
          The best parts of movies
        </h1>
        <PlayRandomVideoButton className="inline-flex min-h-11 items-center justify-center gap-2 self-start whitespace-nowrap rounded-2xl bg-yellow-400 px-4 py-3 text-sm font-semibold text-neutral-950 transition-colors hover:bg-yellow-300 disabled:opacity-60 sm:min-h-0 sm:self-auto sm:rounded-lg sm:py-2" />
      </div>
      <HomeBrowseToolbar
        sort={sort}
        titleQuery={titleQuery}
      />

      {videos.length === 0 ? (
        <HomeEmptyState
          canSubmit={Boolean(currentUser)}
          titleQuery={titleQuery}
          clearSearchHref={clearSearchHref}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video) => (
            <VideoCard
              key={video.id}
              {...video}
              canManage={Boolean(currentUser)}
              nextEligibleUpvoteAt={
                nextEligibleUpvoteAtByVideoId.get(video.id) ?? null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

async function getNextEligibleUpvoteAtByVideoId(
  cookieStore: Awaited<ReturnType<typeof cookies>>,
  videoIds: number[]
): Promise<Map<number, Date>> {
  if (videoIds.length === 0) {
    return new Map();
  }

  const anonymousVoterCookie = tryReadAnonymousVoterCookie(
    cookieStore.get(ANONYMOUS_VOTER_COOKIE_NAME)?.value
  );

  if (!anonymousVoterCookie) {
    return new Map();
  }

  const now = Date.now();
  const votes = await db.videoUpvote.findMany({
    where: {
      videoId: {
        in: videoIds,
      },
      voterKeyHash: hashAnonymousVoterId(anonymousVoterCookie.voterId),
    },
    orderBy: [{ videoId: "asc" }, { createdAt: "desc" }],
    select: {
      videoId: true,
      createdAt: true,
    },
  });
  const nextEligibleByVideoId = new Map<number, Date>();

  for (const vote of votes) {
    if (nextEligibleByVideoId.has(vote.videoId)) {
      continue;
    }

    const nextEligibleUpvoteAt = new Date(
      vote.createdAt.getTime() + UPVOTE_COOLDOWN_MS
    );

    if (nextEligibleUpvoteAt.getTime() > now) {
      nextEligibleByVideoId.set(vote.videoId, nextEligibleUpvoteAt);
    }
  }

  return nextEligibleByVideoId;
}
