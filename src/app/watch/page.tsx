"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import MultiEngineVideoPlayer from "@/components/MultiEngineVideoPlayer";

function WatchContent() {
  const sp = useSearchParams();
  const batchId = sp.get("batchId") || "";
  const subjectId = sp.get("subjectId") || "";
  const topicId = sp.get("topicId") || "";
  const lectureId = sp.get("lectureId") || "";
  const initialTitle = sp.get("title") || "Lecture Player";
  const initialDuration = sp.get("duration") || "";
  const initialHls = sp.get("hlsUrl") || "";
  const initialMpd = sp.get("mpdUrl") || "";
  const initialFallback = sp.get("fallbackUrl") || sp.get("fallback") || "";

  const [streamInfo, setStreamInfo] = useState({
    title: initialTitle,
    duration: initialDuration,
    hlsUrl: initialHls,
    mpdUrl: initialMpd,
    fallbackUrl: initialFallback,
    resolved: Boolean(initialHls || initialMpd || initialFallback),
  });

  useEffect(() => {
    if (streamInfo.resolved || !lectureId) return;
    const qs = new URLSearchParams({
      batchId,
      subjectId,
      childId: lectureId,
    });
    fetch(`/api/resolve-stream?${qs.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        setStreamInfo({
          title: data?.details?.title || initialTitle,
          duration: data?.details?.duration || initialDuration,
          hlsUrl: data?.hlsUrl || data?.video_url || "",
          mpdUrl: data?.mpdUrl || "",
          fallbackUrl: data?.fallbackUrl || "",
          resolved: true,
        });
      })
      .catch(() => {
        setStreamInfo((prev) => ({ ...prev, resolved: true }));
      });
  }, [batchId, subjectId, lectureId, initialTitle, initialDuration, streamInfo.resolved]);

  const backHref =
    batchId && subjectId && topicId
      ? `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicId)}`
      : batchId
        ? `/batch/${encodeURIComponent(batchId)}`
        : "/";

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        ...(batchId ? [{ label: "Batch", href: `/batch/${encodeURIComponent(batchId)}` }] : []),
        { label: streamInfo.title },
      ]}
      hideTelegramPopup
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link href={backHref} className="btn btn-secondary">
          ← Back to Chapter
        </Link>
        {batchId && subjectId && topicId && lectureId && (
          <Link
            href={`/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicId)}/schedule/${encodeURIComponent(lectureId)}`}
            className="btn btn-secondary"
          >
            View Notes &amp; Timeline
          </Link>
        )}
      </div>

      <div className="mb-4">
        <h1 className="page-title">{streamInfo.title}</h1>
        <p className="page-subtitle">
          Multi-Engine Study Vibe Player — supports HLS (.m3u8), MPEG-DASH (.mpd via Shaka &amp;
          Dash.js), and MP4
        </p>
      </div>

      {streamInfo.resolved ? (
        <MultiEngineVideoPlayer
          lectureId={lectureId}
          batchId={batchId}
          title={streamInfo.title}
          durationLabel={streamInfo.duration}
          hlsUrl={streamInfo.hlsUrl}
          mpdUrl={streamInfo.mpdUrl}
          fallbackUrl={streamInfo.fallbackUrl}
        />
      ) : (
        <div className="aspect-video w-full rounded-xl bg-black flex items-center justify-center text-slate-400">
          Resolving lecture stream...
        </div>
      )}
    </AppShell>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-400">
          Loading player...
        </div>
      }
    >
      <WatchContent />
    </Suspense>
  );
}
