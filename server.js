require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
const PORT = process.env.PORT || 3000;
const QUESTIONS_FILE = path.join(__dirname, 'questions.json');
const PROGRESS_FILE  = path.join(__dirname, 'progress.json');
const SESSIONS_FILE  = path.join(__dirname, 'sessions.json');

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// --- Helpers ---

function loadQuestions() {
  try {
    const raw = fs.readFileSync(QUESTIONS_FILE, 'utf8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

function saveQuestions(questions) {
  fs.writeFileSync(QUESTIONS_FILE, JSON.stringify(questions, null, 2));
}

function loadProgress() {
  try { return JSON.parse(fs.readFileSync(PROGRESS_FILE, 'utf8')); } catch { return {}; }
}
function saveProgress(p) { fs.writeFileSync(PROGRESS_FILE, JSON.stringify(p, null, 2)); }

function loadSessions() {
  try { return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8')); } catch { return []; }
}
function saveSessions(s) { fs.writeFileSync(SESSIONS_FILE, JSON.stringify(s, null, 2)); }

function randomSample(arr, n) {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

const FRM_TOPICS = [
  'Foundations of Risk Management',
  'Quantitative Analysis',
  'Financial Markets and Products',
  'Valuation and Risk Models',
];

// --- Routes ---

// GET /api/questions — all questions, optional ?topic= filter
app.get('/api/questions', (req, res) => {
  let questions = loadQuestions();
  const { topic } = req.query;
  if (topic && topic !== 'All') {
    questions = questions.filter(
      (q) => q.topic.toLowerCase().includes(topic.toLowerCase())
    );
  }
  res.json(questions);
});

// GET /api/stats — counts per topic
app.get('/api/stats', (req, res) => {
  const questions = loadQuestions();
  const stats = {};
  FRM_TOPICS.forEach((t) => (stats[t] = 0));
  stats['Other'] = 0;

  questions.forEach((q) => {
    if (FRM_TOPICS.includes(q.topic)) {
      stats[q.topic]++;
    } else {
      stats['Other']++;
    }
  });

  res.json({ total: questions.length, byTopic: stats });
});

// DELETE /api/questions/:id
app.delete('/api/questions/:id', (req, res) => {
  const { id } = req.params;
  let questions = loadQuestions();
  const before = questions.length;
  questions = questions.filter((q) => q.id !== id);
  if (questions.length === before) {
    return res.status(404).json({ error: 'Question not found' });
  }
  saveQuestions(questions);
  res.json({ success: true });
});

// Helper: call Claude to generate a batch of questions
async function generateBatch(topic, batchCount, examplesText, chapter) {
  const chapterLine = chapter
    ? `Focus SPECIFICALLY on this chapter: "${chapter}". All questions must be directly related to the content of this chapter.`
    : 'Vary the subtopics within the main topic.';
  const subtopicValue = chapter ? chapter : 'specific subtopic name';

  const prompt = `You are an FRM Part 1 exam question writer for GARP (Global Association of Risk Professionals).

Generate ${batchCount} new multiple choice questions on the topic: "${topic}".

${chapterLine}

${examplesText}

Requirements:
- Each question must have exactly 4 options (A, B, C, D)
- Include a clear, educational explanation for the correct answer
- Match FRM Part 1 difficulty (technical, calculation-based or conceptual)
- Do NOT duplicate any example questions

Return ONLY a valid JSON array with no markdown, no code fences, no commentary. Each object must have these exact fields:
{
  "topic": "${topic}",
  "subtopic": "${subtopicValue}",
  "question": "the full question text",
  "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
  "correct": "A" or "B" or "C" or "D",
  "explanation": "detailed explanation of why the correct answer is right",
  "difficulty": "easy" or "medium" or "hard"
}`;

  const message = await anthropic.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 8192,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = message.content[0].text.trim();
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\[[\s\S]*\]/);
    if (match) return JSON.parse(match[0]);
    return [];
  }
}

// POST /api/generate — generate N questions via Claude (chunked for large counts)
app.post('/api/generate', async (req, res) => {
  const { topic, count = 5, chapter } = req.body;
  if (!topic) return res.status(400).json({ error: 'topic is required' });

  const questions = loadQuestions();
  // Use chapter-specific examples if a chapter is specified
  const topicQuestions = questions.filter((q) => {
    const topicMatch = q.topic.toLowerCase().includes(topic.toLowerCase());
    if (!chapter) return topicMatch;
    return topicMatch && (q.subtopic || '').toLowerCase().includes(chapter.toLowerCase());
  });
  const fallbackExamples = chapter
    ? questions.filter((q) => q.topic.toLowerCase().includes(topic.toLowerCase()))
    : [];
  const examplePool = topicQuestions.length >= 2 ? topicQuestions : fallbackExamples;
  const examples = randomSample(examplePool, 3);
  const examplesText = examples.length > 0
    ? `Here are example questions to match in style and difficulty:\n${JSON.stringify(examples, null, 2)}`
    : 'No existing examples available — use standard FRM Part 1 difficulty.';

  // Split into chunks of max 15 to stay within token limits
  const CHUNK_SIZE = 15;
  const chunks = [];
  let remaining = count;
  while (remaining > 0) {
    chunks.push(Math.min(remaining, CHUNK_SIZE));
    remaining -= CHUNK_SIZE;
  }

  try {
    const allGenerated = [];
    for (const batchCount of chunks) {
      const batch = await generateBatch(topic, batchCount, examplesText, chapter);
      if (Array.isArray(batch)) allGenerated.push(...batch);
    }

    if (allGenerated.length === 0) {
      return res.status(500).json({ error: 'Claude returned no valid questions' });
    }

    const now = new Date().toISOString().split('T')[0];
    const newQuestions = allGenerated.map((q) => ({
      id: uuidv4(),
      topic: q.topic || topic,
      subtopic: q.subtopic || '',
      question: q.question,
      options: q.options,
      correct: q.correct,
      explanation: q.explanation,
      difficulty: q.difficulty || 'medium',
      source: 'generated',
      createdAt: now,
    }));

    const all = loadQuestions();
    all.push(...newQuestions);
    saveQuestions(all);

    res.json({ generated: newQuestions });
  } catch (err) {
    console.error('Generate error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/answer — record a single answer, update per-question progress
app.post('/api/answer', (req, res) => {
  const { questionId, correct } = req.body;
  if (!questionId) return res.status(400).json({ error: 'questionId required' });
  const progress = loadProgress();
  if (!progress[questionId]) progress[questionId] = { attempts: 0, correct: 0, lastSeen: null };
  progress[questionId].attempts++;
  if (correct) progress[questionId].correct++;
  progress[questionId].lastSeen = new Date().toISOString().split('T')[0];
  progress[questionId].lastCorrect = correct; // track most recent result for filtering
  saveProgress(progress);
  res.json({ success: true });
});

// GET /api/progress — all per-question stats
app.get('/api/progress', (req, res) => res.json(loadProgress()));

// POST /api/sessions — save a completed session
app.post('/api/sessions', (req, res) => {
  const session = req.body;
  if (!session || session.total === 0) return res.status(400).json({ error: 'empty session' });
  session.id = session.id || uuidv4();
  session.savedAt = new Date().toISOString();
  const sessions = loadSessions();
  sessions.unshift(session); // newest first
  saveSessions(sessions);
  res.json({ success: true });
});

// GET /api/sessions — all past sessions
app.get('/api/sessions', (req, res) => res.json(loadSessions()));

app.listen(PORT, () => {
  console.log(`FRM Question Bank running at http://localhost:${PORT}`);
});
