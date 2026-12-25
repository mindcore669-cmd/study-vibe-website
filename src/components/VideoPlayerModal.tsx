"use client";

import React from "react";
import Link from "next/link";
import MultiEngineVideoPlayer from "./MultiEngineVideoPlayer";

export interface VideoModalInfo {
  lectureId: string;
  batchId: string;
  subjectId: string;
  title: string;
  duration?: string;
  hlsUrl?: string;
  mpdUrl?: string;
  fallbackUrl?: string;
}

interface VideoPlayerModalProps {
  video: VideoModalInfo | null;
  onClose: () => void;
}

export default function VideoPlayerModal({ video, onClose }: VideoPlayerModalProps) {
  if (!video) return null;

  const watchParams = new URLSearchParams({
    batchId: video.batchId,
    subjectId: video.subjectId,
    lectureId: video.lectureId,
    title: video.title,
    duration: video.duration || "",
    hlsUrl: video.hlsUrl || "",
    mpdUrl: video.mpdUrl || "",
    fallbackUrl: video.fallbackUrl || "",
  });

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="video-modal-card">
        <div className="modal-header">
          <h3 className="modal-title truncate">{video.title}</h3>
          <div className="flex items-center gap-2">
            <Link
              href={`/watch?${watchParams.toString()}`}
              className="btn btn-secondary text-xs py-1 px-2.5"
              onClick={onClose}
            >
              Open Full Player ↗
            </Link>
            <button
              onClick={onClose}
              className="modal-close-btn"
              aria-label="Close Player"
              type="button"
            >
              ✕
            </button>
          </div>
        </div>
        <div className="p-2 bg-black">
          <MultiEngineVideoPlayer
            lectureId={video.lectureId}
            batchId={video.batchId}
            title={video.title}
            durationLabel={video.duration}
            hlsUrl={video.hlsUrl}
            mpdUrl={video.mpdUrl}
            fallbackUrl={video.fallbackUrl}
            compact
          />
        </div>
      </div>
    </div>
  );
}
