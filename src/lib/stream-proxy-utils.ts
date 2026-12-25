export function encodeBase64Url(str: string): string {
  return Buffer.from(str, "utf-8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function decodeBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4);
  return Buffer.from(padded, "base64").toString("utf-8");
}

export function isAllowedStreamTarget(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Block loopback/private IPs to avoid SSRF
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function buildDashProxyUrl(mpdUrl: string): string {
  try {
    const parsed = new URL(mpdUrl);
    const dir = `${parsed.origin}${parsed.pathname.slice(0, parsed.pathname.lastIndexOf("/") + 1)}`;
    const file = parsed.pathname.slice(parsed.pathname.lastIndexOf("/") + 1) || "manifest.mpd";
    const b64 = encodeBase64Url(dir);
    return `/api/dash-proxy/${b64}/${file}${parsed.search}`;
  } catch {
    return mpdUrl;
  }
}

export function rewriteM3u8Manifest(manifestText: string, manifestUrl: string): string {
  const parsedManifest = new URL(manifestUrl);
  const query = parsedManifest.search;

  const resolveAndProxy = (rawRef: string) => {
    const trimmed = rawRef.trim();
    if (!trimmed) return trimmed;
    const resolved = new URL(trimmed, manifestUrl);
    if (query && !resolved.search) {
      resolved.search = query;
    }
    return `/api/stream-proxy?url=${encodeURIComponent(resolved.toString())}`;
  };

  return manifestText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        // Rewrite URI="..." attributes inside #EXT-X-KEY, #EXT-X-MAP, #EXT-X-MEDIA, etc.
        return line.replace(/URI="([^"]+)"/gi, (_m, uri) => `URI="${resolveAndProxy(uri)}"`);
      }
      return resolveAndProxy(trimmed);
    })
    .join("\n");
}

export function rewriteMpdManifest(
  mpdXml: string,
  baseDirUrl: string,
  proxyBasePrefix: string,
): string {
  // Rewrite absolute BaseURL tags to proxy path, or leave relative ones to resolve naturally
  let out = mpdXml.replace(/<BaseURL>([^<]+)<\/BaseURL>/gi, (_m, inner) => {
    const clean = inner.trim();
    if (/^https?:\/\//i.test(clean)) {
      const normalizedDir = clean.endsWith("/") ? clean : `${clean}/`;
      return `<BaseURL>/api/dash-proxy/${encodeBase64Url(normalizedDir)}/</BaseURL>`;
    }
    return `<BaseURL>${clean}</BaseURL>`;
  });

  // If no top-level BaseURL exists, inject BaseURL right after <MPD ...> opening tag
  // so relative SegmentTemplate / SegmentURL paths stay anchored to proxyBasePrefix
  if (!/<BaseURL>/i.test(out)) {
    const safePrefix = proxyBasePrefix.endsWith("/") ? proxyBasePrefix : `${proxyBasePrefix}/`;
    out = out.replace(/(<MPD\b[^>]*>)/i, `$1\n  <BaseURL>${safePrefix}</BaseURL>`);
  }

  void baseDirUrl;
  return out;
}
