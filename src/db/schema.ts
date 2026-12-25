import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  serial,
  index,
} from "drizzle-orm/pg-core";

export const batches = pgTable(
  "batches",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    byName: text("by_name").default(""),
    startDate: text("start_date").default(""),
    endDate: text("end_date").default(""),
    language: text("language").default("Hinglish"),
    previewImage: text("preview_image").default(""),
    feeTotal: integer("fee_total").default(0).notNull(),
    type: text("type").default("E_BATCH"),
    slug: text("slug").default(""),
    examCategory: text("exam_category").default("GENERAL"),
    isFeatured: boolean("is_featured").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("batches_name_idx").on(table.name)],
);

export const subjects = pgTable(
  "subjects",
  {
    id: text("id").primaryKey(),
    batchId: text("batch_id")
      .notNull()
      .references(() => batches.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    imageUrl: text("image_url").default(""),
    lectureCount: integer("lecture_count").default(0).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => [index("subjects_batch_idx").on(table.batchId)],
);

export const topics = pgTable(
  "topics",
  {
    id: text("id").primaryKey(),
    batchId: text("batch_id").notNull(),
    subjectId: text("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    videosCount: integer("videos_count").default(0).notNull(),
    notesCount: integer("notes_count").default(0).notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => [index("topics_batch_subject_idx").on(table.batchId, table.subjectId)],
);

export const contents = pgTable(
  "contents",
  {
    id: text("id").primaryKey(),
    batchId: text("batch_id").notNull(),
    subjectId: text("subject_id").notNull(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    contentType: text("content_type").notNull(), // videos | notes | DppNotes | DppVideos | exercises
    title: text("title").notNull(),
    teacherName: text("teacher_name").default(""),
    duration: text("duration").default(""),
    thumbnailUrl: text("thumbnail_url").default(""),
    hlsUrl: text("hls_url").default(""),
    mpdUrl: text("mpd_url").default(""),
    fallbackUrl: text("fallback_url").default(""),
    pdfUrl: text("pdf_url").default(""),
    pdfFilename: text("pdf_filename").default(""),
    quizId: text("quiz_id").default(""),
    startTime: text("start_time").default(""),
    timelineJson: text("timeline_json").default("[]"),
    attachmentsJson: text("attachments_json").default("[]"),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (table) => [
    index("contents_lookup_idx").on(
      table.batchId,
      table.subjectId,
      table.topicId,
      table.contentType,
    ),
  ],
);

export const dppQuizzes = pgTable("dpp_quizzes", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  subjectName: text("subject_name").default(""),
  chapterName: text("chapter_name").default(""),
  totalMarks: integer("total_marks").default(40).notNull(),
  maxDuration: integer("max_duration").default(30).notNull(),
  questionsJson: text("questions_json").notNull(),
});

export const enrollments = pgTable(
  "enrollments",
  {
    id: serial("id").primaryKey(),
    sessionKey: text("session_key").default("default").notNull(),
    batchId: text("batch_id").notNull(),
    batchName: text("batch_name").notNull(),
    previewImage: text("preview_image").default(""),
    byName: text("by_name").default(""),
    language: text("language").default("Hinglish"),
    feeTotal: integer("fee_total").default(0).notNull(),
    enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  },
  (table) => [index("enrollments_session_batch_idx").on(table.sessionKey, table.batchId)],
);

export const watchProgress = pgTable(
  "watch_progress",
  {
    id: serial("id").primaryKey(),
    sessionKey: text("session_key").default("default").notNull(),
    lectureId: text("lecture_id").notNull(),
    batchId: text("batch_id").default(""),
    title: text("title").default(""),
    currentTime: integer("current_time").default(0).notNull(),
    duration: integer("duration").default(0).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [index("watch_progress_lookup_idx").on(table.sessionKey, table.lectureId)],
);

export const quizAttempts = pgTable(
  "quiz_attempts",
  {
    id: serial("id").primaryKey(),
    sessionKey: text("session_key").default("default").notNull(),
    quizId: text("quiz_id").notNull(),
    quizTitle: text("quiz_title").notNull(),
    score: integer("score").notNull(),
    maxScore: integer("max_score").notNull(),
    correctCount: integer("correct_count").notNull(),
    incorrectCount: integer("incorrect_count").notNull(),
    unattemptedCount: integer("unattempted_count").notNull(),
    elapsedSec: integer("elapsed_sec").notNull(),
    answersJson: text("answers_json").notNull(),
    submittedAt: timestamp("submitted_at").defaultNow().notNull(),
  },
  (table) => [index("quiz_attempts_lookup_idx").on(table.sessionKey, table.quizId)],
);

export const accessSessions = pgTable("access_sessions", {
  id: serial("id").primaryKey(),
  token: text("token").notNull().unique(),
  isAdmin: boolean("is_admin").default(false).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
