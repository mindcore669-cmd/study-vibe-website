import { NextRequest, NextResponse } from "next/server";
import {
  buildDashProxyUrl,
  isAllowedStreamTarget,
  rewriteM3u8Manifest,
  rewriteMpdManifest,
} from "@/lib/stream-proxy-utils";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type, Accept",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url") || "";

  if (!targetUrl || !isAllowedStreamTarget(targetUrl)) {
    return NextResponse.json(
      { success: false, error: "Invalid or missing stream url" },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  try {
    const headers: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (compatible; PWStudyVibe/1.0)",
      Accept: "*/*",
    };
    const range = req.headers.get("range");
    if (range) {
      headers.Range = range;
    }

    const upstream = await fetch(targetUrl, {
      headers,
      redirect: "follow",
    });

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { success: false, error: `Upstream returned ${upstream.status}` },
        { status: upstream.status, headers: CORS_HEADERS },
      );
    }

    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    const isM3u8 =
      /\.m3u8(\?|#|$)/i.test(targetUrl) ||
      contentType.includes("mpegurl") ||
      contentType.includes("m3u8");
    const isMpd =
      /\.mpd(\?|#|$)/i.test(targetUrl) ||
      contentType.includes("dash+xml");

    if (isM3u8) {
      const text = await upstream.text();
      const rewritten = rewriteM3u8Manifest(text, upstream.url || targetUrl);
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    }

    if (isMpd) {
      const xml = await upstream.text();
      const finalUrl = upstream.url || targetUrl;
      const proxiedSelf = buildDashProxyUrl(finalUrl);
      const basePrefix = proxiedSelf.slice(0, proxiedSelf.lastIndexOf("/") + 1);
      const dir = finalUrl.slice(0, finalUrl.lastIndexOf("/") + 1);
      const rewritten = rewriteMpdManifest(xml, dir, basePrefix);
      return new NextResponse(rewritten, {
        status: 200,
        headers: {
          ...CORS_HEADERS,
          "Content-Type": "application/dash+xml; charset=utf-8",
          "Cache-Control": "no-cache",
        },
      });
    }

    const resHeaders = new Headers(CORS_HEADERS);
    if (contentType) resHeaders.set("Content-Type", contentType);
    else if (/\.ts(\?|#|$)/i.test(targetUrl)) resHeaders.set("Content-Type", "video/mp2t");
    else if (/\.mp4(\?|#|$)/i.test(targetUrl)) resHeaders.set("Content-Type", "video/mp4");
    else if (/\.m4s(\?|#|$)/i.test(targetUrl)) resHeaders.set("Content-Type", "video/iso.segment");
    else resHeaders.set("Content-Type", "application/octet-stream");

    const acceptRanges = upstream.headers.get("accept-ranges");
    if (acceptRanges) resHeaders.set("Accept-Ranges", acceptRanges);
    const contentRange = upstream.headers.get("content-range");
    if (contentRange) resHeaders.set("Content-Range", contentRange);
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) resHeaders.set("Content-Length", contentLength);

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err) {
    console.error("GET /api/stream-proxy error:", err);
    return NextResponse.json(
      { success: false, error: "Stream proxy failed" },
      { status: 502, headers: CORS_HEADERS },
    );
  }
}
