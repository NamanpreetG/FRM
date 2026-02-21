# FRM Question Bank — AI Coding Agent Instructions

## Project Overview
**FRM Part 1 Study Question Bank**: An Express.js + vanilla JS application for studying Financial Risk Manager certification exam questions. Users can quiz themselves from a local question bank, generate AI-powered questions via Claude, and track progress across 4 FRM topics.

**Tech Stack**: Node.js (Express), vanilla JavaScript (frontend), Claude API (generation), file-based JSON storage (no database).

## Architecture

### Data Layer
- **Single-file JSON storage** (no database): `questions.json`, `progress.json`, `sessions.json`
- Helper functions in `server.js` (lines 20-37): `loadQuestions()`, `saveQuestions()`, `loadProgress()`, `loadSessions()`
- Questions schema: `{ id, topic, subtopic, question, options: {A,B,C,D}, correct, explanation, difficulty, source, createdAt }`
- Progress schema: `{ questionId: { attempts, correct, lastSeen } }` (per-question success rates)

### Backend (server.js)
- **Question Generation** (POST `/api/generate`): Chunks requests (max 15 questions/batch) to avoid token limits; calls Claude with few-shot examples from existing questions
- **Question CRUD**: GET `/api/questions` (with `?topic=` filter), DELETE `/api/questions/:id`
- **Progress Tracking** (POST `/api/answer`): Records individual answer correctness; updates per-question statistics daily
- **Session Logging** (POST `/api/sessions`): Captures quiz attempts (correct count, topic, answers array) for historical analysis
- **Stats Aggregation** (GET `/api/stats`): Counts per FRM topic; groups non-standard topics as "Other"

### Frontend (public/app.js)
- **State Management**: Single global `state` object (680 lines) + `session` object for current attempt
- **View Switching**: 4 tabs (quiz, bank, stats, history) controlled by CSS class `.active` toggle
- **Quiz Workflow**: 3 phases — (1) setup (topic + generation, 2) running quiz (show question, collect answer, reveal explanation), (3) results screen with wrong answers recap
- **Progress Persistence**: Calls backend on every answer; frontend also maintains local state object

## Key Patterns & Conventions

### Claude Integration (server.js ~lines 108-145)
- **JSON Extraction**: Prompt returns raw JSON array (no markdown fences). Fallback regex `/([\s\S]*)/` if parsing fails
- **Chunking Strategy**: Split large generation requests into 15-question batches to stay within token limits (model: claude-opus-4-6)
- **Few-Shot Examples**: Sample 3 existing questions from the topic to guide Claude's style/difficulty
- **Required JSON Fields**: Exactly 4 options (A-D), one correct letter, explanation string, difficulty (easy/medium/hard)

### Frontend State & Events
- **Immutable Patterns**: State updates by reassigning properties, not mutations (e.g., `state.quizIndex++`)
- **Event Delegation**: Option buttons generated dynamically; click handler captures answer in `handleAnswer()` which updates local state + calls `POST /api/answer`
- **DOM Utilities**: `$()` helper for `getElementById()` to avoid repetition
- **Explanation Styling**: Shown after answer; correct answers get `.correct` class, wrong get `.wrong` class

### Topic System
- **4 Core FRM Topics**: Hardcoded in `server.js` line 48 (FRM_TOPICS array)
- **Topic Filtering**: Both backend (`/api/questions?topic=X`) and frontend (`questionsForTopic()`) support case-insensitive matching
- **Unknown Topics**: Stored as-is but grouped under "Other" in stats

## Workflows

### To Add a Question
1. Manual: POST to `/api/questions` (endpoint missing—add handler to save new questions)
2. Generate: POST `/api/generate` with topic and count; Claude creates + server saves

### To Generate Questions
- Frontend: Select topic in setup, choose count (5–15), click "Generate"
- Backend: Chunks into batches, includes 3 similar examples, parses JSON response, assigns UUIDs + timestamps
- Check `questions.json` after generation

### To Debug Progress Tracking
- Frontend updates `state.progress` on each answer
- Backend persists to `progress.json` via POST `/api/answer`
- Per-question record: `{ attempts: N, correct: M, lastSeen: YYYY-MM-DD }`

## External Dependencies
- **@anthropic-ai/sdk**: Claude API calls (API key from `process.env.ANTHROPIC_API_KEY`)
- **express**: HTTP server + static file serving
- **uuid**: Generate unique question IDs
- **dotenv**: Load `.env` for API credentials
- **nodemon** (dev): Auto-restart on file changes

## Development Notes

### Running Locally
```bash
npm install
npm start        # runs server.js on port 3000
npm run dev      # nodemon watch mode
```

### Adding New Endpoints
- Follow REST convention (`/api/*`)
- Use `loadX()` / `saveX()` helpers for file I/O
- Return JSON; validate required fields

### Extending Generation Logic
- Modify prompt template in `generateBatch()` (line ~113) to adjust question style
- Adjust CHUNK_SIZE (line ~162) if changing model context limits
- Test few-shot examples work with new topic strings

### Debugging Frontend State
- `console.log(state, session)` in browser console
- Check `state.quizQueue` to see loaded questions
- Monitor `state.progress[questionId]` for tracking accuracy
