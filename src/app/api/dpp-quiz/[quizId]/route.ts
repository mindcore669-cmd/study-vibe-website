import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { quizAttempts } from "@/db/schema";
import { getDppQuizById } from "@/lib/curriculum-service";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ quizId: string }> },
) {
  try {
    const { quizId } = await context.params;
    const decodedId = decodeURIComponent(quizId);
    const quiz = await getDppQuizById(decodedId);

    if (!quiz) {
      return NextResponse.json(
        { success: false, error: "DPP Quiz not found" },
        { status: 404 },
      );
    }

    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";
    const recentAttempts = await db
      .select()
      .from(quizAttempts)
      .where(eq(quizAttempts.quizId, decodedId))
      .orderBy(desc(quizAttempts.submittedAt))
      .limit(5);

    return NextResponse.json({
      success: true,
      quiz: {
        id: quiz.id,
        title: quiz.title,
        subjectName: quiz.subjectName,
        chapterName: quiz.chapterName,
        totalMarks: quiz.totalMarks,
        maxDuration: quiz.maxDuration,
        questions: quiz.questions,
      },
      recentAttempts: recentAttempts.filter((a) => a.sessionKey === sessionKey || sessionKey === "default"),
    });
  } catch (err) {
    console.error("GET /api/dpp-quiz error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load DPP quiz" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ quizId: string }> },
) {
  try {
    const { quizId } = await context.params;
    const decodedId = decodeURIComponent(quizId);
    const body = await req.json();
    const sessionKey = req.cookies.get("pw_session_key")?.value || "default";

    const [inserted] = await db
      .insert(quizAttempts)
      .values({
        sessionKey,
        quizId: decodedId,
        quizTitle: String(body.quizTitle || "DPP Quiz"),
        score: Number(body.score || 0),
        maxScore: Number(body.maxScore || 0),
        correctCount: Number(body.correctCount || 0),
        incorrectCount: Number(body.incorrectCount || 0),
        unattemptedCount: Number(body.unattemptedCount || 0),
        elapsedSec: Number(body.elapsedSec || 0),
        answersJson: JSON.stringify(body.answers || {}),
      })
      .returning();

    return NextResponse.json({ success: true, attempt: inserted });
  } catch (err) {
    console.error("POST /api/dpp-quiz error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to save quiz attempt" },
      { status: 500 },
    );
  }
}
