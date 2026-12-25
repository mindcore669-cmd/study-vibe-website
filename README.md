# STUDY VIBE — PW Free Batches

Free batches, lectures, notes and DPPs by STUDY VIBE — HLS & MPEG-DASH video playback, PDF notes, and interactive DPP quizzes.

## Tech Stack
- Next.js 16 (App Router)
- React 19
- PostgreSQL + Drizzle ORM
- Tailwind CSS 4
- HLS.js / Shaka Player / dash.js for video

## Getting Started

### Prerequisites
- Node.js 20+
- PostgreSQL database

### Setup
1. Clone the repo
2. Install dependencies: `npm install`
3. Copy env example: `cp .env.example .env.local` and fill `DATABASE_URL`
4. Run migrations / seed if needed
5. Start dev server: `npm run dev`

Open http://localhost:3000

## Deployment
This is a full-stack Next.js app with API routes + database. It cannot run on GitHub Pages (static only). Deploy to Vercel / Render / Railway with a Postgres database.

## License
Private — STUDY VIBE
