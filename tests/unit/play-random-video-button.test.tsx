import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PlayRandomVideoButton from "@/components/PlayRandomVideoButton";

vi.mock("@/components/VideoModal", () => ({
  default: ({
    youtubeId,
    sceneTitle,
  }: {
    youtubeId: string;
    sceneTitle: string;
  }) => (
    <div data-testid="video-modal" data-youtube-id={youtubeId}>
      {sceneTitle}
    </div>
  ),
}));

describe("PlayRandomVideoButton", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens a modal with the random scene returned by the API", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 42,
        youtubeId: "abc123def45",
        movieTitle: "Heat",
        director: "Michael Mann",
        sceneTitle: "Downtown shootout",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlayRandomVideoButton />);

    fireEvent.click(
      screen.getByRole("button", { name: /play a random scene/i })
    );

    await waitFor(() => {
      expect(screen.getByTestId("video-modal")).toHaveTextContent(
        "Downtown shootout"
      );
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/videos/random", {
      cache: "no-store",
    });
    expect(screen.getByTestId("video-modal")).toHaveAttribute(
      "data-youtube-id",
      "abc123def45"
    );
  });

  it("shows the API error message when no scene is available", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "There are no videos to play yet." }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PlayRandomVideoButton />);

    fireEvent.click(
      screen.getByRole("button", { name: /play a random scene/i })
    );

    await waitFor(() => {
      expect(
        screen.getByText("There are no videos to play yet.")
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId("video-modal")).not.toBeInTheDocument();
  });
});
