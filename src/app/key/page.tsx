"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MultiEngineVideoPlayer from "@/components/MultiEngineVideoPlayer";

export default function AccessKeyPage() {
  const router = useRouter();
  const [adminKey, setAdminKey] = useState("");
  const [showAdmin, setShowAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const activateSession = async (mode: "student" | "admin") => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "admin" ? { mode: "admin", adminPasscode: adminKey } : { mode: "student" },
        ),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || "Verification failed");
        return;
      }
      router.push("/");
    } catch {
      setErrorMsg("Unable to verify session. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070d18] text-slate-100 flex flex-col items-center px-4 py-10">
      <div className="w-full max-w-2xl space-y-6 text-center">
        {/* Brand Row */}
        <div className="flex items-center justify-center gap-3">
          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center font-black text-white shadow-lg">
            PW
          </div>
          <span className="text-xl font-bold text-cyan-400 tracking-tight">Study Vibe</span>
        </div>

        <div className="inline-block px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-semibold">
          Verified Access · 24-Hour Study Session
        </div>

        <h1 className="text-4xl sm:text-5xl font-black tracking-tight leading-tight">
          <span className="block text-blue-300">One Place.</span>
          <span className="block text-pink-400">Unlock Access.</span>
        </h1>

        <p className="text-sm sm:text-base text-slate-400 max-w-md mx-auto">
          Free PW Batches, Lectures, Notes &amp; DPPs. Verify once to unlock your 24-hour study
          session.
        </p>

        {/* Main Access Card */}
        <section className="bg-[#0e1726]/90 border border-white/10 rounded-2xl p-6 text-left space-y-4 shadow-2xl">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400 shrink-0">
              🔑
            </div>
            <div>
              <h2 className="text-lg font-bold">Student Access Key</h2>
              <p className="text-xs text-slate-400">
                Activate 24 hours of uninterrupted access to all batches, lectures, PDFs &amp; DPPs.
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs">
              {errorMsg}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => activateSession("student")}
            className="w-full py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-[#0b84b8] via-[#4b6ee0] to-[#b84294] hover:brightness-110 transition cursor-pointer"
          >
            {loading ? "Activating..." : "Unlock 24-Hour Study Session →"}
          </button>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
            <span>24-hour session · Free access</span>
            <button
              type="button"
              onClick={() => setShowAdmin((v) => !v)}
              className="text-cyan-400 hover:underline bg-transparent border-0 cursor-pointer"
            >
              {showAdmin ? "Hide Admin Passcode" : "Admin Passcode"}
            </button>
          </div>

          {showAdmin && (
            <div className="pt-2 border-t border-white/10 flex gap-2">
              <input
                type="password"
                placeholder="Enter Admin Passcode (STUDYVIBE2026)"
                value={adminKey}
                onChange={(e) => setAdminKey(e.target.value)}
                className="flex-1 bg-[#162238] border border-white/15 rounded-xl px-3 py-2 text-sm text-white outline-none"
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => activateSession("admin")}
                className="btn btn-primary"
              >
                Verify
              </button>
            </div>
          )}
        </section>

        {/* Key Generation Tutorial Section */}
        <section className="bg-[#0e1726]/90 border border-white/10 rounded-2xl p-6 text-left space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">
                Video Guide
              </span>
              <h2 className="text-lg font-bold">KEY GENERATE TUT</h2>
              <p className="text-xs text-slate-400">Showing key tutorial stream</p>
            </div>
            <Link href="/" className="btn btn-secondary text-xs">
              ← Back to Batches
            </Link>
          </div>

          <MultiEngineVideoPlayer
            lectureId="key_tutorial_video"
            title="Key Generation Tutorial"
            hlsUrl="https://learntopper.in/key/master.m3u8"
            mpdUrl="https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd"
            fallbackUrl="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4"
            compact
          />
        </section>

        <p className="text-xs text-slate-500">Secure Access · Study Vibe Student Library</p>
      </div>
    </div>
  );
}
