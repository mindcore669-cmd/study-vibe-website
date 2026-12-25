import { NextRequest, NextResponse } from "next/server";
import { getTopicsForSubject } from "@/lib/curriculum-service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ batchId: string; subjectId: string }> },
) {
  try {
    const { batchId, subjectId } = await context.params;
    const { subject, topics } = await getTopicsForSubject(
      decodeURIComponent(batchId),
      decodeURIComponent(subjectId),
    );

    if (!subject) {
      return NextResponse.json(
        { success: false, error: "Subject not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      subject: {
        _id: subject.id,
        name: subject.name,
        slug: subject.slug,
      },
      data: topics.map((t) => ({
        _id: t.id,
        id: t.id,
        name: t.name,
        slug: t.slug,
        videos: t.videosCount,
        notes: t.notesCount,
      })),
      paginate: {
        totalCount: topics.length,
        limit: 50,
      },
    });
  } catch (err) {
    console.error("GET topics error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load chapters" },
      { status: 500 },
    );
  }
}
