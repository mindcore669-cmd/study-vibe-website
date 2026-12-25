import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { watchProgress } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const { searchParams } = new URL(req.url);
    const lectureId = searchParams.get("lectureId") || "";

    if (!lectureId) {
      const all = await db
        .select()
        .from(watchProgress)
        .where(eq(watchProgress.sessionKey, sessionKey));
      return NextResponse.json({ success: true, progress: all });
    }

    const [row] = await db
      .select()
      .from(watchProgress)
      .where(
        and(eq(watchProgress.sessionKey, sessionKey), eq(watchProgress.lectureId, lectureId)),
      )
      .limit(1);

    return NextResponse.json({ success: true, progress: row || null });
  } catch (err) {
    console.error("GET /api/progress error:", err);
    return NextResponse.json({ success: false, error: "Failed to load progress" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const body = await req.json();
    const lectureId = String(body.lectureId || "").trim();
    if (!lectureId) {
      return NextResponse.json({ success: false, error: "Missing lectureId" }, { status: 400 });
    }

    const currentTime = Math.max(0, Math.floor(Number(body.currentTime || 0)));
    const duration = Math.max(0, Math.floor(Number(body.duration || 0)));

    const [existing] = await db
      .select()
      .from(watchProgress)
      .where(
        and(eq(watchProgress.sessionKey, sessionKey), eq(watchProgress.lectureId, lectureId)),
      )
      .limit(1);

    if (existing) {
      await db
        .update(watchProgress)
        .set({
          currentTime,
          duration,
          title: String(body.title || existing.title || ""),
          updatedAt: new Date(),
        })
        .where(eq(watchProgress.id, existing.id));
    } else {
      await db.insert(watchProgress).values({
        sessionKey,
        lectureId,
        batchId: String(body.batchId || ""),
        title: String(body.title || ""),
        currentTime,
        duration,
      });
    }

    return NextResponse.json({ success: true, currentTime, duration });
  } catch (err) {
    console.error("POST /api/progress error:", err);
    return NextResponse.json({ success: false, error: "Failed to save progress" }, { status: 500 });
  }
}
