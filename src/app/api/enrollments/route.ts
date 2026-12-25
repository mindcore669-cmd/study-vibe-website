import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { enrollments } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const rows = await db
      .select()
      .from(enrollments)
      .where(eq(enrollments.sessionKey, sessionKey))
      .orderBy(desc(enrollments.enrolledAt));

    return NextResponse.json({
      success: true,
      batches: rows.map((r) => ({
        _id: r.batchId,
        id: r.batchId,
        name: r.batchName,
        previewImage: r.previewImage || "",
        byName: r.byName || "",
        language: r.language || "Hinglish",
        feeTotal: r.feeTotal,
        enrolledAt: r.enrolledAt,
      })),
    });
  } catch (err) {
    console.error("GET /api/enrollments error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load enrollments" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const body = await req.json();
    const batchId = String(body.batchId || "").trim();
    if (!batchId) {
      return NextResponse.json({ success: false, error: "Missing batchId" }, { status: 400 });
    }

    const existing = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.sessionKey, sessionKey), eq(enrollments.batchId, batchId)))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(enrollments).values({
        sessionKey,
        batchId,
        batchName: String(body.name || "Untitled Batch"),
        previewImage: String(body.previewImage || ""),
        byName: String(body.byName || ""),
        language: String(body.language || "Hinglish"),
        feeTotal: Number(body.feeTotal || 0),
      });
    }

    return NextResponse.json({ success: true, enrolled: true });
  } catch (err) {
    console.error("POST /api/enrollments error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to enroll batch" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const { searchParams } = new URL(req.url);
    const batchId = searchParams.get("batchId") || "";
    if (!batchId) {
      return NextResponse.json({ success: false, error: "Missing batchId" }, { status: 400 });
    }

    await db
      .delete(enrollments)
      .where(and(eq(enrollments.sessionKey, sessionKey), eq(enrollments.batchId, batchId)));

    return NextResponse.json({ success: true, enrolled: false });
  } catch (err) {
    console.error("DELETE /api/enrollments error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to unenroll batch" },
      { status: 500 },
    );
  }
}
