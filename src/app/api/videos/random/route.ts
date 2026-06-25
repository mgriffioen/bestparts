import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const count = await db.video.count();

  if (count === 0) {
    return NextResponse.json(
      { error: "There are no videos to play yet." },
      { status: 404 }
    );
  }

  const skip = Math.floor(Math.random() * count);
  const [video] = await db.video.findMany({ take: 1, skip });

  if (!video) {
    return NextResponse.json(
      { error: "There are no videos to play yet." },
      { status: 404 }
    );
  }

  return NextResponse.json(video);
}
