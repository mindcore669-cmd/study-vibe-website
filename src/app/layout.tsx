import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "PW — Free batches, lectures, notes and DPPs by STUDY VIBE",
  description:
    "Free batches, lectures, notes and DPPs by STUDY VIBE — HLS & MPEG-DASH video playback, PDF notes, and interactive DPP quizzes.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
