"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import PdfOptionsModal, { PdfModalInfo } from "@/components/PdfOptionsModal";
import VideoPlayerModal, { VideoModalInfo } from "@/components/VideoPlayerModal";

interface ScheduleData {
  _id: string;
  id: string;
  topic: string;
  teacherName?: string;
  startTime?: string;
  hlsUrl?: string;
  mpdUrl?: string;
  fallbackUrl?: string;
  subject?: { name?: string };
  videoDetails?: {
    image?: string;
    duration?: string;
  };
  timeline?: { time?: string; topic?: string }[];
  attachments?: { id: string; title: string; badge: string; url: string }[];
}

export default function ScheduleDetailsPage() {
  const params = useParams<{
    batchId: string;
    subjectId: string;
    topicId: string;
    scheduleId: string;
  }>();

  const batchId = decodeURIComponent(params.batchId || "");
  const subjectId = decodeURIComponent(params.subjectId || "");
  const topicId = decodeURIComponent(params.topicId || "");
  const scheduleId = decodeURIComponent(params.scheduleId || "");

  const [data, setData] = useState<ScheduleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePdf, setActivePdf] = useState<PdfModalInfo | null>(null);
  const [activeVideo, setActiveVideo] = useState<VideoModalInfo | null>(null);

  useEffect(() => {
    if (!batchId || !subjectId || !scheduleId) return;
    setLoading(true);
    fetch(
      `/api/batches/${encodeURIComponent(batchId)}/subjects/${encodeURIComponent(subjectId)}/schedule/${encodeURIComponent(scheduleId)}`,
    )
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.data) {
          setData(res.data);
        }
      })
      .finally(() => setLoading(false));
  }, [batchId, subjectId, scheduleId]);

  const backHref = `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicId)}`;

  return (
    <AppShell
      breadcrumbs={[
        { label: "Batches", href: "/" },
        { label: "Subjects", href: `/batch/${encodeURIComponent(batchId)}` },
        {
          label: "Chapters",
          href: `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}`,
        },
        { label: "Resources", href: backHref },
        { label: data?.topic || "Lecture Details" },
      ]}
    >
      <div className="schedule-back-row">
        <Link href={backHref} className="btn btn-secondary">
          ← Back
        </Link>
      </div>

      {loading ? (
        <div className="item-row">
          <div className="skeleton w-full" style={{ height: 120 }} />
        </div>
      ) : !data ? (
        <div className="item-row justify-center py-10 text-red-400">
          Lecture details not found.
        </div>
      ) : (
        <>
          <div className="schedule-hero-card">
            <div className="schedule-hero-main">
              <div className="item-video-thumb schedule-hero-thumb">
                {data.videoDetails?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.videoDetails.image}
                    alt={data.topic}
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="card-thumb-placeholder">▶</div>
                )}
              </div>
              <div className="item-details">
                {data.subject?.name && (
                  <span className="badge badge-primary mb-2">{data.subject.name}</span>
                )}
                <h1 className="page-title text-lg">{data.topic}</h1>
                <div className="item-meta">
                  {data.teacherName && <span>{data.teacherName}</span>}
                  {data.videoDetails?.duration && <span>· {data.videoDetails.duration}</span>}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  setActiveVideo({
                    lectureId: data.id,
                    batchId,
                    subjectId,
                    title: data.topic,
                    duration: data.videoDetails?.duration,
                    hlsUrl: data.hlsUrl,
                    mpdUrl: data.mpdUrl,
                    fallbackUrl: data.fallbackUrl,
                  })
                }
              >
                ▶ Watch Lecture
              </button>
              <Link
                href={`/watch?${new URLSearchParams({
                  batchId,
                  subjectId,
                  topicId,
                  lectureId: data.id,
                  title: data.topic,
                  duration: data.videoDetails?.duration || "",
                  hlsUrl: data.hlsUrl || "",
                  mpdUrl: data.mpdUrl || "",
                  fallbackUrl: data.fallbackUrl || "",
                }).toString()}`}
                className="btn btn-secondary"
              >
                Full Player ↗
              </Link>
            </div>
          </div>

          <div className="schedule-section">
            <h2 className="schedule-section-title">
              Notes &amp; Attachments ({data.attachments?.length || 0})
            </h2>
            {data.attachments && data.attachments.length > 0 ? (
              <div className="notes-grid">
                {data.attachments.map((att) => (
                  <div key={att.id} className="note-card">
                    <div>
                      <span className="badge badge-primary mb-2">{att.badge}</span>
                      <h3 className="note-card-title">{att.title}</h3>
                      <span className="note-card-date">PDF Document</span>
                    </div>
                    <div className="note-card-actions">
                      <button
                        type="button"
                        className="note-action-btn"
                        onClick={() => setActivePdf({ title: att.title, url: att.url })}
                      >
                        See
                      </button>
                      <a
                        href={`${att.url}${att.url.includes("?") ? "&" : "?"}download=1`}
                        download
                        className="note-action-btn no-underline"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="item-row justify-center py-8 text-[var(--text-muted)]">
                No notes or attachments available for this lecture.
              </div>
            )}
          </div>

          {data.timeline && data.timeline.length > 0 && (
            <div className="schedule-section">
              <h2 className="schedule-section-title">Topics Covered</h2>
              <div className="list-stack">
                {data.timeline.map((t, idx) => (
                  <div key={idx} className="item-row">
                    <div className="item-details">
                      <div className="item-title">{t.topic}</div>
                      {t.time && (
                        <div className="item-meta">
                          <span>Timestamp: {t.time}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <PdfOptionsModal pdf={activePdf} onClose={() => setActivePdf(null)} />
      <VideoPlayerModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </AppShell>
  );
}
