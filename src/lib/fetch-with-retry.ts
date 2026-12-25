/**
 * Client-side fetch helper with retries.
 *
 * The site runs on a free-tier host that sleeps when idle. The first request
 * after a sleep can fail (502 from the proxy while the instance boots) or the
 * very first open of a batch can race the one-time curriculum seeding in the
 * DB. Retrying a few times with a short backoff makes Batch -> Subjects ->
 * Chapters -> Contents navigation reliable instead of showing an empty page.
 */

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchJsonWithRetry(
  url: string,
  attempts = 3,
  baseDelayMs = 1500,
): Promise<Record<string, unknown>> {
  let lastError: unknown = null;

  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { cache: "no-store" });

      // 5xx usually means the free server is still waking up - retry.
      if (res.status >= 500 && i < attempts - 1) {
        await sleep(Math.min(baseDelayMs * 2 ** i, 6000));
        continue;
      }

      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (data && typeof data === "object") {
        return data;
      }
      return { success: false, error: `Unexpected response (HTTP ${res.status})` };
    } catch (err) {
      lastError = err;
      if (i < attempts - 1) {
        await sleep(Math.min(baseDelayMs * 2 ** i, 6000));
        continue;
      }
      throw err instanceof Error ? err : new Error(String(lastError || "Network error"));
    }
  }

  return { success: false, error: "Request failed after retries" };
}
