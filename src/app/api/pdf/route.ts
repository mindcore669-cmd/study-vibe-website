import { NextRequest, NextResponse } from "next/server";
import { generateStudyPdfBuffer } from "@/lib/pdf-generator";
import { isAllowedStreamTarget } from "@/lib/stream-proxy-utils";

export const dynamic = "force-dynamic";

function safeFilename(title: string): string {
  const clean = title
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .trim()
    .replace(/\s+/g, "_");
  return `${clean || "Class_Notes"}.pdf`;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const externalUrl = searchParams.get("url") || "";
    const title = searchParams.get("title") || "Class Notes";
    const batchName = searchParams.get("batch") || "PW Study Vibe";
    const subjectName = searchParams.get("subject") || "General";
    const chapterName = searchParams.get("chapter") || "Chapter Notes";
    const docType = searchParams.get("type") === "dpp" ? "dpp" : "notes";
    const forceDownload = searchParams.get("download") === "1";

    const filename = safeFilename(title);
    const disposition = `${forceDownload ? "attachment" : "inline"}; filename="${filename}"`;

    if (externalUrl && isAllowedStreamTarget(externalUrl)) {
      const upstream = await fetch(externalUrl, { redirect: "follow" });
      if (upstream.ok) {
        const arrayBuf = await upstream.arrayBuffer();
        return new NextResponse(Buffer.from(arrayBuf), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": disposition,
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    }

    const pdfBuf = generateStudyPdfBuffer({
      title,
      batchName,
      subjectName,
      chapterName,
      docType,
    });

    return new NextResponse(new Uint8Array(pdfBuf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(pdfBuf.byteLength),
        "Content-Disposition": disposition,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch (err) {
    console.error("GET /api/pdf error:", err);
    return NextResponse.json(
      { success: false, error: "Failed to generate PDF" },
      { status: 500 },
    );
  }
}
