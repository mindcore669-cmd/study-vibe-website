import { NextRequest, NextResponse } from "next/server";
import { getBatchesPaginated } from "@/lib/batch-catalog";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "48");
    const q = searchParams.get("q") || "";

    const result = await getBatchesPaginated({ page, limit, q });
    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error("GET /api/batches error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to load batches" },
      { status: 500 },
    );
  }
}
