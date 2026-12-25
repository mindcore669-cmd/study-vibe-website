"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import VideoPlayerModal, { VideoModalInfo } from "@/components/VideoPlayerModal";

interface DppQuestion {
  id: string;
  order: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: "Easy" | "Medium" | "Hard";
  marks: number;
  negativeMarks: number;
  solutionVideoUrl?: string;
}

interface QuizData {
  id: string;
  title: string;
  subjectName: string;
  chapterName: string;
  totalMarks: number;
  maxDuration: number;
  questions: DppQuestion[];
}

function formatClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function DppQuizInner() {
  const params = useParams<{ quizId: string }>();
  const sp = useSearchParams();
  const router = useRouter();
  const quizId = decodeURIComponent(params.quizId || "");
  const batchId = sp.get("batchId") || "";
  const subjectId = sp.get("subjectId") || "";
  const topicId = sp.get("topicId") || "";

  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [bookmarks, setBookmarks] = useState<Record<string, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mode, setMode] = useState<"quiz" | "summary" | "review">("quiz");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [solutionVideo, setSolutionVideo] = useState<VideoModalInfo | null>(null);

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    fetch(`/api/dpp-quiz/${encodeURIComponent(quizId)}`)
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.quiz) {
          setQuiz(res.quiz);
        } else {
          setError(res?.error || "Failed to load DPP Quiz");
        }
      })
      .catch((err) => setError(err.message || "Network error"))
      .finally(() => setLoading(false));
  }, [quizId]);

  useEffect(() => {
    if (!quiz || mode !== "quiz") return;
    const t = setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => clearInterval(t);
  }, [quiz, mode]);

  const summary = useMemo(() => {
    if (!quiz) {
      return { score: 0, maxScore: 0, correct: 0, incorrect: 0, unattempted: 0, accuracy: 0 };
    }
    let score = 0;
    let maxScore = 0;
    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;

    for (const q of quiz.questions) {
      maxScore += q.marks || 4;
      const chosen = answers[q.id];
      if (chosen === undefined) {
        unattempted += 1;
      } else if (chosen === q.correctIndex) {
        correct += 1;
        score += q.marks || 4;
      } else {
        incorrect += 1;
        score -= q.negativeMarks ?? 1;
      }
    }
    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return { score, maxScore, correct, incorrect, unattempted, accuracy };
  }, [quiz, answers]);

  const exitQuiz = () => {
    if (batchId && subjectId && topicId) {
      router.push(
        `/batch/${encodeURIComponent(batchId)}/subject/${encodeURIComponent(subjectId)}/topic/${encodeURIComponent(topicId)}`,
      );
    } else {
      router.push("/");
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    setConfirmSubmit(false);
    setMode("summary");
    const allChecked: Record<string, boolean> = {};
    quiz.questions.forEach((q) => {
      allChecked[q.id] = true;
    });
    setCheckedMap(allChecked);

    try {
      await fetch(`/api/dpp-quiz/${encodeURIComponent(quiz.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quizTitle: quiz.title,
          score: summary.score,
          maxScore: summary.maxScore,
          correctCount: summary.correct,
          incorrectCount: summary.incorrect,
          unattemptedCount: summary.unattempted,
          elapsedSec,
          answers,
        }),
      });
    } catch {
      // ignore network error
    }
  };

  const handleRetake = () => {
    setAnswers({});
    setCheckedMap({});
    setBookmarks({});
    setCurrentIdx(0);
    setElapsedSec(0);
    setMode("quiz");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center gap-3 text-slate-400">
        <div className="w-10 h-10 rounded-full border-3 border-white/20 border-t-blue-500 animate-spin" />
        <span>Loading DPP Quiz...</span>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <h2 className="text-lg font-bold text-red-400">{error || "Quiz not found"}</h2>
        <button type="button" onClick={exitQuiz} className="btn btn-primary">
          Go Back
        </button>
      </div>
    );
  }

  const questions = quiz.questions || [];
  const q = questions[currentIdx];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[var(--surface)] border-b border-[var(--border-subtle)] px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={exitQuiz}
              className="icon-btn"
              aria-label="Exit Quiz"
              title="Back to Chapter"
            >
              ←
            </button>
            <div className="min-w-0">
              <div className="font-bold text-sm truncate">{quiz.title}</div>
              <div className="text-xs text-[var(--text-muted)]">
                {quiz.subjectName} · {questions.length} Questions
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs font-mono font-bold">
              ⏱ {formatClock(elapsedSec)}
            </div>
            {mode !== "summary" && (
              <button
                type="button"
                onClick={() => setPaletteOpen((v) => !v)}
                className="btn btn-secondary text-xs py-1.5 px-3"
              >
                Q {currentIdx + 1}/{questions.length}
              </button>
            )}
            {mode === "quiz" && (
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="btn btn-green text-xs py-1.5 px-3"
              >
                Submit
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Quiz Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 pb-24">
        {mode === "summary" ? (
          <div className="space-y-6">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 text-center space-y-4">
              <span className="badge badge-primary">DPP Quiz Completed</span>
              <h1 className="text-2xl font-extrabold">{quiz.title}</h1>
              <div className="text-4xl font-black text-[var(--accent-green)]">
                {summary.score} / {summary.maxScore}
              </div>
              <p className="text-sm text-[var(--text-muted)]">
                Time Taken: {formatClock(elapsedSec)} · Accuracy: {summary.accuracy}%
              </p>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                  <div className="text-xl font-extrabold text-emerald-400">{summary.correct}</div>
                  <div className="text-xs text-[var(--text-muted)]">Correct</div>
                </div>
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30">
                  <div className="text-xl font-extrabold text-red-400">{summary.incorrect}</div>
                  <div className="text-xs text-[var(--text-muted)]">Incorrect</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-500/10 border border-slate-500/30">
                  <div className="text-xl font-extrabold text-slate-300">{summary.unattempted}</div>
                  <div className="text-xs text-[var(--text-muted)]">Skipped</div>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setCurrentIdx(0);
                    setMode("review");
                  }}
                  className="btn btn-primary"
                >
                  Review Solutions
                </button>
                <button type="button" onClick={handleRetake} className="btn btn-secondary">
                  Retake Quiz
                </button>
                <button type="button" onClick={exitQuiz} className="btn btn-secondary">
                  Back to Chapter
                </button>
              </div>
            </div>

            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5">
              <h2 className="font-bold mb-3 text-sm">Question-wise Performance</h2>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {questions.map((item, idx) => {
                  const chosen = answers[item.id];
                  const isCorrect = chosen === item.correctIndex;
                  const color =
                    chosen === undefined
                      ? "bg-[var(--surface-2)] border-[var(--border)] text-[var(--text-muted)]"
                      : isCorrect
                        ? "bg-emerald-500/20 border-emerald-500 text-emerald-300"
                        : "bg-red-500/20 border-red-500 text-red-300";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setCurrentIdx(idx);
                        setMode("review");
                      }}
                      className={`h-10 rounded-lg border font-bold text-xs cursor-pointer ${color}`}
                    >
                      Q{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : q ? (
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 sm:p-6 space-y-5">
            {/* Question Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm">Question {currentIdx + 1}</span>
                <span className="badge badge-primary">{q.difficulty}</span>
                <span className="badge">
                  +{q.marks} / -{q.negativeMarks}
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  setBookmarks((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                }
                className={`btn text-xs py-1 px-2.5 ${
                  bookmarks[q.id] ? "btn-blue" : "btn-secondary"
                }`}
              >
                {bookmarks[q.id] ? "★ Bookmarked" : "☆ Bookmark"}
              </button>
            </div>

            {/* Question Statement */}
            <div className="text-base font-semibold leading-relaxed">{q.question}</div>

            {/* Options */}
            <div className="space-y-3">
              {q.options.map((opt, oIdx) => {
                const label = String.fromCharCode(65 + oIdx);
                const chosen = answers[q.id];
                const isSelected = chosen === oIdx;
                const showSolution = mode === "review" || checkedMap[q.id];
                const isCorrectOpt = q.correctIndex === oIdx;

                let borderClass = "border-[var(--border)] bg-[var(--surface-2)]";
                if (showSolution) {
                  if (isCorrectOpt) {
                    borderClass = "border-emerald-500 bg-emerald-500/15 text-emerald-200";
                  } else if (isSelected && !isCorrectOpt) {
                    borderClass = "border-red-500 bg-red-500/15 text-red-200";
                  }
                } else if (isSelected) {
                  borderClass = "border-[var(--primary)] bg-blue-500/15";
                }

                return (
                  <button
                    key={oIdx}
                    type="button"
                    disabled={mode === "review"}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                    className={`w-full text-left p-3.5 rounded-xl border flex items-start gap-3 transition cursor-pointer ${borderClass}`}
                  >
                    <span className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center font-bold text-xs shrink-0">
                      {label}
                    </span>
                    <span className="text-sm pt-0.5">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Solution / Explanation */}
            {(mode === "review" || checkedMap[q.id]) && (
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                <div className="text-xs font-bold text-[var(--accent-green)]">
                  Correct Answer: Option {String.fromCharCode(65 + q.correctIndex)}
                </div>
                <p className="text-sm text-[var(--text-muted)]">{q.explanation}</p>
                {q.solutionVideoUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setSolutionVideo({
                        lectureId: q.id,
                        batchId: batchId || "quiz",
                        subjectId: subjectId || "quiz",
                        title: `Video Solution — Q${currentIdx + 1}: ${quiz.title}`,
                        hlsUrl: q.solutionVideoUrl,
                      })
                    }
                    className="btn btn-primary text-xs mt-2"
                  >
                    ▶ Watch Video Solution
                  </button>
                )}
              </div>
            )}

            {/* Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="btn btn-secondary disabled:opacity-40"
                >
                  ← Previous
                </button>
                {mode === "quiz" && answers[q.id] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => {
                        const copy = { ...prev };
                        delete copy[q.id];
                        return copy;
                      })
                    }
                    className="btn btn-secondary"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                {mode === "quiz" && (
                  <button
                    type="button"
                    disabled={answers[q.id] === undefined}
                    onClick={() =>
                      setCheckedMap((prev) => ({ ...prev, [q.id]: true }))
                    }
                    className="btn btn-blue disabled:opacity-40"
                  >
                    Check Answer
                  </button>
                )}
                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                    className="btn btn-primary"
                  >
                    Save &amp; Next →
                  </button>
                ) : mode === "quiz" ? (
                  <button
                    type="button"
                    onClick={() => setConfirmSubmit(true)}
                    className="btn btn-green"
                  >
                    Finish &amp; Submit
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode("summary")}
                    className="btn btn-primary"
                  >
                    Back to Summary
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </main>

      {/* Question Palette Drawer */}
      {paletteOpen && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPaletteOpen(false);
          }}
        >
          <div className="pdf-modal-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold">Question Palette</h3>
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="modal-close-btn"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((item, idx) => {
                const answered = answers[item.id] !== undefined;
                const active = idx === currentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(idx);
                      setPaletteOpen(false);
                    }}
                    className={`h-10 rounded-lg border font-bold text-xs cursor-pointer ${
                      active
                        ? "border-blue-400 bg-blue-600 text-white"
                        : answered
                          ? "border-emerald-500 bg-emerald-500/20 text-emerald-300"
                          : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal */}
      {confirmSubmit && (
        <div
          className="modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmSubmit(false);
          }}
        >
          <div className="pdf-modal-card p-6 space-y-4 text-center">
            <h3 className="text-lg font-extrabold">Submit DPP Quiz?</h3>
            <p className="text-sm text-[var(--text-muted)]">
              Answered: {Object.keys(answers).length} / {questions.length} questions.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button type="button" onClick={handleSubmitQuiz} className="btn btn-green">
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}

      <VideoPlayerModal video={solutionVideo} onClose={() => setSolutionVideo(null)} />
    </div>
  );
}

export default function DppQuizPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-slate-400">
          Loading DPP Quiz...
        </div>
      }
    >
      <DppQuizInner />
    </Suspense>
  );
}
