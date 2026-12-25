import { NextRequest, NextResponse } from "next/server";
import { getScheduleDetailsById } from "@/lib/curriculum-service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: {
    params: Promise<{ batchId: string; subjectId: string; scheduleId: string }>;
  },
) {
  try {
    const { batchId, subjectId, scheduleId } = await context.params;
    const item = await getScheduleDetailsById(
      decodeURIComponent(batchId),
      decodeURIComponent(subjectId),
      decodeURIComponent(scheduleId),
    );

    if (!item) {
      return NextResponse.json(
        { success: false, error: "Schedule details not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        _id: item.id,
        id: item.id,
        topic: item.title,
        teacherName: item.teacherName,
        startTime: item.startTime,
        url: item.hlsUrl,
        hlsUrl: item.hlsUrl,
        mpdUrl: item.mpdUrl,
        fallbackUrl: item.fallbackUrl,
        subject: { name: item.subjectName },
        videoDetails: {
          _id: item.id,
          name: item.title,
          image: item.thumbnailUrl,
          duration: item.duration,
          videoUrl: item.hlsUrl,
        },
        timeline: item.timeline,
        attachments: item.attachments,
      },
    });
  } catch (err) {
    console.error("GET schedule details error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load lecture details" },
      { status: 500 },
    );
  }
}
