import { NextRequest, NextResponse } from "next/server";
import {
  decodeBase64Url,
  isAllowedStreamTarget,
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
  try {
    const reqUrl = req.nextUrl;
    let b64Base = reqUrl.searchParams.get("b64") || "";
    const restAll = reqUrl.searchParams.getAll("rest").filter(Boolean);
    let restParam = restAll.join("/");

    if (!b64Base || !restParam) {
      const stripped = reqUrl.pathname.replace(/^\/api\/dash-proxy\/?/, "");
      const parts = stripped.split("/").filter(Boolean);
      if (parts.length >= 2) {
        b64Base = parts[0];
        restParam = parts.slice(1).join("/");
      }
    }

    if (!b64Base || !restParam) {
      return NextResponse.json(
        { success: false, error: "Invalid dash-proxy parameters" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const decodedBase = decodeBase64Url(b64Base);
    const normalizedBase = decodedBase.endsWith("/") ? decodedBase : `${decodedBase}/`;

    const extraParams = new URLSearchParams(reqUrl.searchParams);
    extraParams.delete("b64");
    extraParams.delete("rest");
    const extraQuery = extraParams.toString();
    const upstreamUrl = `${normalizedBase}${restParam}${extraQuery ? `?${extraQuery}` : ""}`;

    if (!isAllowedStreamTarget(upstreamUrl)) {
      return NextResponse.json(
        { success: false, error: "Blocked target URL" },
        { status: 400, headers: CORS_HEADERS },
      );
    }

    const headers: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (compatible; PWStudyVibe/1.0)",
      Accept: "*/*",
    };
    const range = req.headers.get("range");
    if (range) headers.Range = range;

    const upstream = await fetch(upstreamUrl, { headers, redirect: "follow" });
    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { success: false, error: `Upstream DASH returned ${upstream.status}` },
        { status: upstream.status, headers: CORS_HEADERS },
      );
    }

    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    const isMpd =
      /\.mpd(\?|#|$)/i.test(restParam) || contentType.includes("dash+xml");

    if (isMpd) {
      const xml = await upstream.text();
      const rewritten = rewriteMpdManifest(
        xml,
        normalizedBase,
        `/api/dash-proxy/${b64Base}/`,
      );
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
    else if (/\.m4s(\?|#|$)/i.test(restParam)) resHeaders.set("Content-Type", "video/iso.segment");
    else if (/\.mp4(\?|#|$)/i.test(restParam)) resHeaders.set("Content-Type", "video/mp4");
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
    console.error("GET /api/dash-proxy error:", err);
    return NextResponse.json(
      { success: false, error: "DASH proxy error" },
      { status: 502, headers: CORS_HEADERS },
    );
  }
}
