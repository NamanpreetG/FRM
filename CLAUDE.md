# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Run the server
node server.js          # production
npm run dev             # development with nodemon (auto-reload)
```

The app serves on http://localhost:3000.

## Architecture

This is a single-page study app for FRM Part 1 exam prep. It has two layers:

**Backend (`server.js`)** — Express server that:
- Reads/writes three JSON flat-file databases: `questions.json`, `progress.json`, `sessions.json`
- Calls Claude (`claude-opus-4-6`) to generate MCQs on demand via `generateBatch()`, chunking large requests into batches of ≤15 to stay within token limits
- Passes 3 randomly sampled existing questions as style examples in each Claude prompt to ensure consistency

**Frontend (`public/`)** — A single HTML file with inline JS (`app.js`) and CSS (`style.css`):
- Global `state` object in `app.js` holds all runtime state (loaded questions, quiz queue, progress, current view)
- Four tab views: `quiz`, `bank`, `stats`, `history` — each rendered by a dedicated `render*()` function
- The quiz view has three phases managed by `showPhase()`: `setup` → `active` → `results`

## Data Model

**`questions.json`** — array of question objects:
```json
{
  "id": "uuid",
  "topic": "Foundations of Risk Management",
  "subtopic": "Ch 1: ...",
  "question": "...",
  "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
  "correct": "A",
  "explanation": "...",
  "difficulty": "easy|medium|hard",
  "source": "generated",
  "createdAt": "YYYY-MM-DD"
}
```

**`progress.json`** — keyed by question ID:
```json
{ "<uuid>": { "attempts": 5, "correct": 3, "lastSeen": "YYYY-MM-DD", "lastCorrect": true } }
```

**`sessions.json`** — array of completed study sessions (newest first), each with a nested `answers` array.

## FRM Topic Structure

The four topics and their chapters are hardcoded in two places that must stay in sync:
- `server.js`: `FRM_TOPICS` array (topic names only, for stats bucketing)
- `public/app.js`: `FRM_CHAPTERS` object (full chapter lists per topic, drives UI dropdowns)

## Environment

Requires `ANTHROPIC_API_KEY` in `.env`. The `pdfs/` directory (gitignored) is where PDF source files can be dropped for import; `multer` is installed but the import route is not currently wired up in `server.js`.
