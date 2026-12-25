import { NextRequest, NextResponse } from "next/server";
import { getStreamInfoForLecture } from "@/lib/curriculum-service";
import { buildDashProxyUrl } from "@/lib/stream-proxy-utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const batchId = searchParams.get("batchId") || "";
    const subjectId = searchParams.get("subjectId") || "";
    const childId = searchParams.get("childId") || searchParams.get("lectureId") || "";

    const stream = await getStreamInfoForLecture(batchId, subjectId, childId);

    const hlsProxyUrl = stream.hlsUrl
      ? `/api/stream-proxy?url=${encodeURIComponent(stream.hlsUrl)}`
      : "";
    const dashProxyUrl = stream.mpdUrl ? buildDashProxyUrl(stream.mpdUrl) : "";

    return NextResponse.json({
      ...stream,
      hlsProxyUrl,
      dashProxyUrl,
    });
  } catch (err) {
    console.error("GET /api/resolve-stream error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to resolve stream URL" },
      { status: 500 },
    );
  }
}
