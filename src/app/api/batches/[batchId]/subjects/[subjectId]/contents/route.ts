import { NextRequest, NextResponse } from "next/server";
import { getContentsForTopic } from "@/lib/curriculum-service";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ batchId: string; subjectId: string }> },
) {
  try {
    const { batchId, subjectId } = await context.params;
    const { searchParams } = new URL(req.url);
    const topicId = searchParams.get("tag") || searchParams.get("topicId") || "";
    const contentType = searchParams.get("contentType") || "videos";
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "20");

    const result = await getContentsForTopic({
      batchId: decodeURIComponent(batchId),
      subjectRef: decodeURIComponent(subjectId),
      topicRef: decodeURIComponent(topicId),
      contentType,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: result.items.map((item) => ({
        _id: item.id,
        id: item.id,
        topic: item.title,
        name: item.title,
        teacherName: item.teacherName,
        duration: item.duration,
        startTime: item.startTime,
        url: item.hlsUrl || item.mpdUrl || item.fallbackUrl,
        hlsUrl: item.hlsUrl,
        mpdUrl: item.mpdUrl,
        fallbackUrl: item.fallbackUrl,
        pdfUrl: item.pdfUrl,
        pdfFilename: item.pdfFilename,
        quizId: item.quizId,
        videoDetails: {
          _id: item.id,
          name: item.title,
          image: item.thumbnailUrl,
          duration: item.duration,
          videoUrl: item.hlsUrl,
          mpdUrl: item.mpdUrl,
        },
        attachment: item.pdfUrl
          ? {
              name: item.pdfFilename || `${item.title}.pdf`,
              url: item.pdfUrl,
            }
          : null,
        exerciseIds: item.quizId
          ? [
              {
                _id: item.quizId,
                title: item.title,
                exerciseId: item.quizId,
              },
            ]
          : [],
      })),
      subject: result.subject
        ? { _id: result.subject.id, name: result.subject.name, slug: result.subject.slug }
        : null,
      topicMeta: result.topic
        ? { _id: result.topic.id, name: result.topic.name, slug: result.topic.slug }
        : null,
      paginate: {
        totalCount: result.totalCount,
        page: result.page,
        limit: result.limit,
        hasMore: result.page * result.limit < result.totalCount,
      },
    });
  } catch (err) {
    console.error("GET contents error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load chapter contents" },
      { status: 500 },
    );
  }
}
