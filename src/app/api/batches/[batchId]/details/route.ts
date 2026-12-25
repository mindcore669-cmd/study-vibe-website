import { NextRequest, NextResponse } from "next/server";
import { ensureBatchCurriculum } from "@/lib/curriculum-service";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const { batchId } = await context.params;
    const decodedBatchId = decodeURIComponent(batchId);
    const { batch, subjects } = await ensureBatchCurriculum(decodedBatchId);

    return NextResponse.json({
      success: true,
      data: {
        _id: batch.id,
        id: batch.id,
        name: batch.name,
        byName: batch.byName,
        language: batch.language,
        previewImage: batch.previewImage,
        feeTotal: batch.feeTotal,
        examCategory: batch.examCategory,
        subjects: subjects.map((s) => ({
          _id: s.id,
          id: s.id,
          subject: s.name,
          subjectName: s.name,
          slug: s.slug,
          imageUrl: s.imageUrl,
          lectureCount: s.lectureCount,
        })),
      },
    });
  } catch (err) {
    console.error("GET /api/batches/[batchId]/details error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load batch details" },
      { status: 500 },
    );
  }
}
