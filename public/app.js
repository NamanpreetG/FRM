// ============================================================
// FRM Part 1 Question Bank — Frontend App
// ============================================================

const API = '';

// --- State ---
let state = {
  allQuestions: [],
  currentTopic: 'All',
  progress: {},
  // Quiz runtime
  quizQueue: [],
  quizIndex: 0,
  quizLength: 20,
  answeredCount: 0,
  answered: false,
  quizCorrect: 0,
  quizWrong: [],   // array of { question, chosen, correct }
  // Session
  score: { correct: 0, total: 0 },
  currentView: 'quiz',
};

let session = newSession();
function newSession() {
  return { id: crypto.randomUUID(), startedAt: new Date().toISOString(), topic: 'All', correct: 0, total: 0, answers: [] };
}

// --- DOM refs ---
const $ = (id) => document.getElementById(id);
const scoreDisplay       = $('scoreDisplay');
const endSessionBtn      = $('endSessionBtn');
const topicItems         = document.querySelectorAll('.topic-item');
const tabs               = document.querySelectorAll('.tab');
const bankSearch         = $('bankSearch');
const toast              = $('toast');
const loadingOverlay     = $('loadingOverlay');
const setupTopicBtns     = document.querySelectorAll('.setup-topic-btn');
const startFromBankBtn   = $('startFromBankBtn');
const generateStartBtn   = $('generateStartBtn');
const setupGenerateCount = $('setupGenerateCount');
const quizLengthSelect   = $('quizLengthSelect');
const setupBankInfo      = $('setupBankInfo');
const changeTopicBtn     = $('changeTopicBtn');
const skipBtn            = $('skipBtn');
const nextBtn            = $('nextBtn');
const retryBtn           = $('retryBtn');
const newQuizBtn         = $('newQuizBtn');

// ============================================================
// INIT
// ============================================================
(async function init() {
  await Promise.all([loadStats(), loadProgress(), loadAllQuestions()]);
  updateSetupBankInfo();
})();

window.addEventListener('beforeunload', () => {
  if (session.total > 0) {
    navigator.sendBeacon(`${API}/api/sessions`, new Blob([JSON.stringify(session)], { type: 'application/json' }));
  }
});

// ============================================================
// DATA
// ============================================================
async function loadAllQuestions() {
  const res = await fetch(`${API}/api/questions`);
  state.allQuestions = await res.json();
}

function questionsForTopic(topic) {
  if (!topic || topic === 'All') return state.allQuestions;
  return state.allQuestions.filter((q) => q.topic.toLowerCase().includes(topic.toLowerCase()));
}

async function loadStats() {
  const res = await fetch(`${API}/api/stats`);
  const data = await res.json();
  $('count-All').textContent          = data.total;
  $('count-Foundations').textContent  = data.byTopic['Foundations of Risk Management'] || 0;
  $('count-Quantitative').textContent = data.byTopic['Quantitative Analysis'] || 0;
  $('count-Markets').textContent      = data.byTopic['Financial Markets and Products'] || 0;
  $('count-Valuation').textContent    = data.byTopic['Valuation and Risk Models'] || 0;
  return data;
}

async function loadProgress() {
  const res = await fetch(`${API}/api/progress`);
  state.progress = await res.json();
}

// ============================================================
// SIDEBAR TOPICS (affects Bank / Stats filtering)
// ============================================================
topicItems.forEach((item) => {
  item.addEventListener('click', () => {
    topicItems.forEach((i) => i.classList.remove('active'));
    item.classList.add('active');
    state.currentTopic = item.dataset.topic;
    session.topic = state.currentTopic;
    syncSetupTopicBtn(state.currentTopic);
    updateSetupBankInfo();
    if (state.currentView === 'bank') renderBank();
  });
});

// ============================================================
// SETUP SCREEN
// ============================================================
setupTopicBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    setupTopicBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.currentTopic = btn.dataset.topic;
    session.topic = state.currentTopic;
    syncSidebarTopic(state.currentTopic);
    updateSetupBankInfo();
  });
});

function syncSetupTopicBtn(topic) {
  setupTopicBtns.forEach((b) => b.classList.toggle('active', b.dataset.topic === topic));
}
function syncSidebarTopic(topic) {
  topicItems.forEach((item) => item.classList.toggle('active', item.dataset.topic === topic));
}

function updateSetupBankInfo() {
  const qs = questionsForTopic(state.currentTopic);
  const count = qs.length;
  if (count === 0) {
    setupBankInfo.textContent = 'No questions in bank for this topic yet — generate some below';
    startFromBankBtn.disabled = true;
  } else {
    setupBankInfo.textContent = `${count} question${count === 1 ? '' : 's'} available in bank`;
    startFromBankBtn.disabled = false;
  }
}

// Start from bank
startFromBankBtn.addEventListener('click', () => {
  const qs = questionsForTopic(state.currentTopic);
  if (qs.length === 0) return;
  const lengthVal = quizLengthSelect.value;
  const length = lengthVal === 'all' ? qs.length : Math.min(parseInt(lengthVal), qs.length);
  beginQuiz(qs, length);
});

// Generate & Start
generateStartBtn.addEventListener('click', async () => {
  const topic = state.currentTopic === 'All' ? 'Foundations of Risk Management' : state.currentTopic;
  const count = parseInt(setupGenerateCount.value);
  showLoading(`Generating ${count} questions on "${topic}" via Claude...`);
  try {
    const res = await fetch(`${API}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, count }),
    });
    const data = await res.json();
    hideLoading();
    if (!res.ok) { showToast(data.error || 'Generation failed', 'error'); return; }

    state.allQuestions.push(...data.generated);
    await loadStats();
    updateSetupBankInfo();
    showToast(`Generated ${data.generated.length} questions`, 'success');
    beginQuiz(data.generated, data.generated.length);
  } catch (err) {
    hideLoading();
    showToast('Error: ' + err.message, 'error');
  }
});

// ============================================================
// QUIZ — begin / show / answer / end
// ============================================================
function beginQuiz(questions, length) {
  state.quizQueue    = shuffle([...questions]).slice(0, length);
  state.quizLength   = state.quizQueue.length;
  state.quizIndex    = 0;
  state.answeredCount = 0;
  state.quizCorrect  = 0;
  state.quizWrong    = [];
  state.answered     = false;

  showPhase('active');
  showQuestion();
}

function showPhase(phase) {
  $('quizSetup').classList.toggle('hidden', phase !== 'setup');
  $('quizActive').classList.toggle('hidden', phase !== 'active');
  $('quizResults').classList.toggle('hidden', phase !== 'results');
}

function showQuestion() {
  const q = state.quizQueue[state.quizIndex];
  state.answered = false;

  $('quizTopic').textContent      = q.topic;
  $('quizSubtopic').textContent   = q.subtopic || '';
  $('quizDifficulty').textContent = q.difficulty || 'medium';
  $('questionNumber').textContent = `Question ${state.answeredCount + 1} of ${state.quizLength}`;

  const rec = state.progress[q.id];
  const histEl = $('questionHistory');
  if (rec && rec.attempts > 0) {
    const pct = Math.round((rec.correct / rec.attempts) * 100);
    histEl.textContent = `Record: ${rec.correct}/${rec.attempts} (${pct}%)`;
    histEl.className = 'question-history ' + (pct >= 60 ? 'hist-good' : 'hist-weak');
  } else {
    histEl.textContent = 'First time';
    histEl.className = 'question-history hist-new';
  }

  $('quizQuestion').textContent = q.question;

  const optionsEl = $('quizOptions');
  optionsEl.innerHTML = '';
  Object.entries(q.options).forEach(([letter, text]) => {
    const btn = document.createElement('button');
    btn.className = 'option-btn';
    btn.dataset.letter = letter;
    btn.innerHTML = `<span class="option-letter">${letter}.</span><span>${text}</span>`;
    btn.addEventListener('click', () => handleAnswer(letter, q));
    optionsEl.appendChild(btn);
  });

  $('quizExplanation').classList.add('hidden');
  $('quizExplanation').innerHTML = '';
  nextBtn.classList.add('hidden');
  nextBtn.textContent = 'Next';
  skipBtn.classList.remove('hidden');
}

function handleAnswer(chosen, q) {
  if (state.answered) return;
  state.answered = true;

  const isCorrect = chosen === q.correct;
  state.answeredCount++;
  state.score.total++;
  if (isCorrect) { state.score.correct++; state.quizCorrect++; }
  else { state.quizWrong.push({ question: q.question, chosen, correct: q.correct, options: q.options }); }
  updateScoreDisplay();

  // Update progress
  if (!state.progress[q.id]) state.progress[q.id] = { attempts: 0, correct: 0, lastSeen: null };
  state.progress[q.id].attempts++;
  if (isCorrect) state.progress[q.id].correct++;
  state.progress[q.id].lastSeen = new Date().toISOString().split('T')[0];

  // Track in session
  session.total++;
  if (isCorrect) session.correct++;
  session.answers.push({ questionId: q.id, questionText: q.question, topic: q.topic, subtopic: q.subtopic || '', chosen, correctAnswer: q.correct, correct: isCorrect });

  fetch(`${API}/api/answer`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ questionId: q.id, correct: isCorrect }),
  });

  if (state.currentView === 'history') renderLiveSession();

  // Style option buttons
  document.querySelectorAll('.option-btn').forEach((btn) => {
    btn.disabled = true;
    if (btn.dataset.letter === q.correct) btn.classList.add('correct');
    else if (btn.dataset.letter === chosen && !isCorrect) btn.classList.add('wrong');
  });

  const expEl = $('quizExplanation');
  expEl.innerHTML = `<strong>${isCorrect ? 'Correct!' : 'Incorrect.'}</strong> ${q.explanation || ''}`;
  expEl.classList.remove('hidden');

  // Last question?
  const isLast = state.answeredCount >= state.quizLength;
  nextBtn.textContent = isLast ? 'See Results' : 'Next';
  nextBtn.classList.remove('hidden');
  skipBtn.classList.add('hidden');
}

nextBtn.addEventListener('click', () => {
  if (state.answeredCount >= state.quizLength) {
    showResultsScreen();
  } else {
    state.quizIndex++;
    showQuestion();
  }
});

skipBtn.addEventListener('click', () => {
  // Skipped questions don't count as answered — just advance
  state.quizIndex++;
  if (state.quizIndex >= state.quizQueue.length) state.quizIndex = 0;
  showQuestion();
});

changeTopicBtn.addEventListener('click', () => showPhase('setup'));

// ============================================================
// RESULTS SCREEN
// ============================================================
function showResultsScreen() {
  const correct = state.quizCorrect;
  const total   = state.quizLength;
  const pct     = Math.round((correct / total) * 100);

  $('resultsScore').textContent = `${correct} / ${total}`;
  $('resultsPct').textContent   = `${pct}%`;
  $('resultsGrade').textContent =
    pct >= 90 ? 'Excellent work!' :
    pct >= 75 ? 'Good job!' :
    pct >= 60 ? 'Keep practicing!' :
                'Needs more work — review the topics below.';

  // Breakdown of wrong answers
  const breakdown = $('resultsBreakdown');
  breakdown.innerHTML = '';
  if (state.quizWrong.length > 0) {
    const title = document.createElement('p');
    title.className = 'breakdown-title';
    title.textContent = `${state.quizWrong.length} incorrect answer${state.quizWrong.length === 1 ? '' : 's'}:`;
    breakdown.appendChild(title);
    state.quizWrong.forEach((w) => {
      const div = document.createElement('div');
      div.className = 'breakdown-item';
      div.innerHTML = `
        <div class="breakdown-q">${escapeHtml(w.question)}</div>
        <div class="breakdown-detail">You chose <strong>${w.chosen}</strong> · Correct: <strong>${w.correct}</strong> — ${escapeHtml(w.options[w.correct])}</div>
      `;
      breakdown.appendChild(div);
    });
  }

  showPhase('results');
}

retryBtn.addEventListener('click', () => {
  // Re-run same quiz with the same pool, reshuffled
  beginQuiz(state.quizQueue, state.quizLength);
});

newQuizBtn.addEventListener('click', () => {
  showPhase('setup');
  updateSetupBankInfo();
});

// ============================================================
// SCORE & SESSION
// ============================================================
function updateScoreDisplay() {
  const pct = state.score.total > 0 ? Math.round((state.score.correct / state.score.total) * 100) : 0;
  scoreDisplay.textContent = `Score: ${state.score.correct}/${state.score.total}${state.score.total > 0 ? ` (${pct}%)` : ''}`;
}

endSessionBtn.addEventListener('click', async () => {
  if (session.total === 0) { showToast('No answers recorded yet', ''); return; }
  const saved = { correct: session.correct, total: session.total };
  await saveSession();
  session = newSession();
  session.topic = state.currentTopic;
  state.score = { correct: 0, total: 0 };
  updateScoreDisplay();
  showToast(`Session saved — ${saved.correct}/${saved.total} correct`, 'success');
  if (state.currentView === 'history') renderHistory();
});

async function saveSession() {
  try {
    await fetch(`${API}/api/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(session),
    });
  } catch (e) { console.error('Failed to save session', e); }
}

// ============================================================
// TAB SWITCHING
// ============================================================
tabs.forEach((tab) => {
  tab.addEventListener('click', async () => {
    tabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const view = tab.dataset.view;
    state.currentView = view;
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    $(`view-${view}`).classList.add('active');

    if (view === 'quiz') {
      showPhase('setup');
      await loadAllQuestions();
      updateSetupBankInfo();
    }
    if (view === 'bank') {
      await loadAllQuestions();
      renderBank();
    }
    if (view === 'stats') {
      await loadProgress();
      renderStats();
    }
    if (view === 'history') {
      renderHistory();
    }
  });
});

// ============================================================
// QUESTION BANK VIEW
// ============================================================
function renderBank() {
  const search      = bankSearch.value.toLowerCase();
  const bankEmpty   = $('bankEmpty');
  const bankTableEl = $('bankTable');

  let questions = questionsForTopic(state.currentTopic);
  if (search) {
    questions = questions.filter((q) =>
      q.question.toLowerCase().includes(search) ||
      (q.subtopic || '').toLowerCase().includes(search)
    );
  }

  bankTableEl.innerHTML = '';

  if (questions.length === 0) {
    bankEmpty.classList.remove('hidden');
    return;
  }
  bankEmpty.classList.add('hidden');

  questions.forEach((q) => {
    const rec = state.progress[q.id];
    const histBadge = rec
      ? `<span class="badge ${rec.correct / rec.attempts >= 0.6 ? 'badge-good' : 'badge-weak'}">${rec.correct}/${rec.attempts}</span>`
      : '';
    const row = document.createElement('div');
    row.className = 'bank-row';
    row.innerHTML = `
      <div class="bank-row-left">
        <div class="bank-row-question" title="${escapeHtml(q.question)}">${escapeHtml(q.question)}</div>
        <div class="bank-row-meta">
          <span class="badge">${escapeHtml(q.topic)}</span>
          ${q.subtopic ? `<span class="badge badge-dim">${escapeHtml(q.subtopic)}</span>` : ''}
          <span class="badge badge-difficulty">${q.difficulty}</span>
          ${histBadge}
        </div>
      </div>
      <button class="btn btn-danger" data-id="${q.id}">Delete</button>
    `;
    row.querySelector('[data-id]').addEventListener('click', async (e) => deleteQuestion(e.currentTarget.dataset.id));
    bankTableEl.appendChild(row);
  });
}

bankSearch.addEventListener('input', renderBank);

async function deleteQuestion(id) {
  const res = await fetch(`${API}/api/questions/${id}`, { method: 'DELETE' });
  if (res.ok) {
    state.allQuestions = state.allQuestions.filter((q) => q.id !== id);
    await loadStats();
    updateSetupBankInfo();
    renderBank();
    showToast('Question deleted', 'success');
  } else {
    showToast('Failed to delete', 'error');
  }
}

// ============================================================
// STATS VIEW
// ============================================================
async function renderStats() {
  const data = await loadStats();
  const grid = $('statsGrid');
  grid.innerHTML = '';

  grid.appendChild(makeStatCard(data.total, 'Total Questions'));
  Object.entries(data.byTopic).forEach(([topic, count]) => {
    if (count > 0) grid.appendChild(makeStatCard(count, topic));
  });

  const entries = Object.values(state.progress);
  if (entries.length > 0) {
    const totalAttempts = entries.reduce((s, e) => s + e.attempts, 0);
    const totalCorrect  = entries.reduce((s, e) => s + e.correct, 0);
    grid.appendChild(makeStatCard(`${Math.round((totalCorrect / totalAttempts) * 100)}%`, 'All-Time Accuracy'));
    grid.appendChild(makeStatCard(entries.length, 'Questions Attempted'));
    const mastered = entries.filter((e) => e.attempts >= 2 && e.correct / e.attempts >= 0.75).length;
    grid.appendChild(makeStatCard(mastered, 'Mastered (≥75%)'));
  }
}

function makeStatCard(count, label) {
  const card = document.createElement('div');
  card.className = 'stat-card';
  card.innerHTML = `<div class="stat-card-count">${count}</div><div class="stat-card-label">${escapeHtml(String(label))}</div>`;
  return card;
}

// ============================================================
// HISTORY VIEW
// ============================================================
function renderLiveSession() {
  const el = $('liveSessionCard');
  if (!el || session.total === 0) { if (el) el.innerHTML = ''; return; }
  const pct = Math.round((session.correct / session.total) * 100);
  el.innerHTML = `
    <div class="session-card" style="border-color:var(--accent);margin-bottom:16px">
      <div class="session-card-header" id="liveHdr">
        <div class="session-card-left">
          <span class="badge" style="background:rgba(79,142,247,0.2)">Live</span>
          <span class="session-date">Current · ${escapeHtml(session.topic || 'All')}</span>
        </div>
        <div class="session-card-right">
          <span class="session-score ${pct >= 60 ? 'score-good' : 'score-bad'}">${session.correct}/${session.total} (${pct}%)</span>
          <span class="session-chevron">▼</span>
        </div>
      </div>
      <div class="session-answers hidden" id="liveAns"></div>
    </div>`;
  const hdr = el.querySelector('#liveHdr');
  const ans = el.querySelector('#liveAns');
  const chv = el.querySelector('.session-chevron');
  hdr.addEventListener('click', () => {
    const open = !ans.classList.contains('hidden');
    ans.classList.toggle('hidden', open);
    chv.textContent = open ? '▼' : '▲';
    if (!open) { ans.innerHTML = ''; renderSessionAnswers(session.answers, ans); }
  });
}

async function renderHistory() {
  renderLiveSession();
  const [sessionsRes] = await Promise.all([fetch(`${API}/api/sessions`), loadProgress()]);
  const sessions = await sessionsRes.json();

  const summaryEl = $('historySummary');
  $('pastSessionsTitle').textContent = sessions.length > 0 ? 'Past Sessions' : '';

  if (sessions.length === 0 && session.total === 0) {
    summaryEl.innerHTML = '<p class="empty-state" style="padding:20px 0">No sessions yet. Complete a quiz and click End Session.</p>';
    $('sessionsList').innerHTML = '';
    $('weakTitle').textContent = '';
    $('weakList').innerHTML = '';
    return;
  }

  if (sessions.length > 0) {
    const totalCorrect  = sessions.reduce((s, x) => s + x.correct, 0);
    const totalAnswered = sessions.reduce((s, x) => s + x.total, 0);
    const overallPct    = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : 0;
    summaryEl.innerHTML = `
      <div class="history-summary-grid">
        <div class="history-stat"><span class="history-stat-num">${sessions.length}</span><span class="history-stat-label">Sessions</span></div>
        <div class="history-stat"><span class="history-stat-num">${totalAnswered}</span><span class="history-stat-label">Answered</span></div>
        <div class="history-stat"><span class="history-stat-num">${overallPct}%</span><span class="history-stat-label">All-Time Accuracy</span></div>
      </div>`;
  } else {
    summaryEl.innerHTML = '';
  }

  const listEl = $('sessionsList');
  listEl.innerHTML = '';
  sessions.forEach((s) => {
    const pct  = s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0;
    const date = new Date(s.startedAt || s.savedAt).toLocaleString();
    const card = document.createElement('div');
    card.className = 'session-card';
    card.innerHTML = `
      <div class="session-card-header">
        <div class="session-card-left">
          <span class="session-date">${date}</span>
          <span class="badge badge-dim">${escapeHtml(s.topic || 'All')}</span>
        </div>
        <div class="session-card-right">
          <span class="session-score ${pct >= 60 ? 'score-good' : 'score-bad'}">${s.correct}/${s.total} (${pct}%)</span>
          <span class="session-chevron">▼</span>
        </div>
      </div>
      <div class="session-answers hidden"></div>`;
    const hdr = card.querySelector('.session-card-header');
    const ans = card.querySelector('.session-answers');
    const chv = card.querySelector('.session-chevron');
    hdr.addEventListener('click', () => {
      const open = !ans.classList.contains('hidden');
      ans.classList.toggle('hidden', open);
      chv.textContent = open ? '▼' : '▲';
      if (!open && ans.innerHTML === '') renderSessionAnswers(s.answers || [], ans);
    });
    listEl.appendChild(card);
  });

  // Weak questions
  const allQMap = {};
  state.allQuestions.forEach((q) => (allQMap[q.id] = q));
  const weak = Object.entries(state.progress)
    .filter(([, p]) => p.attempts >= 2 && p.correct / p.attempts < 0.6)
    .sort(([, a], [, b]) => (a.correct / a.attempts) - (b.correct / b.attempts))
    .slice(0, 10);

  const weakTitle = $('weakTitle');
  const weakList  = $('weakList');
  if (weak.length > 0) {
    weakTitle.textContent = 'Weak Areas (< 60% accuracy)';
    weakList.innerHTML = '';
    weak.forEach(([qId, p]) => {
      const q = allQMap[qId];
      if (!q) return;
      const pct = Math.round((p.correct / p.attempts) * 100);
      const row = document.createElement('div');
      row.className = 'bank-row';
      row.innerHTML = `
        <div class="bank-row-left">
          <div class="bank-row-question">${escapeHtml(q.question)}</div>
          <div class="bank-row-meta">
            <span class="badge">${escapeHtml(q.topic)}</span>
            <span class="badge badge-weak">${p.correct}/${p.attempts} (${pct}%)</span>
          </div>
        </div>`;
      weakList.appendChild(row);
    });
  } else {
    weakTitle.textContent = '';
    weakList.innerHTML = '';
  }
}

function renderSessionAnswers(answers, container) {
  if (!answers.length) {
    container.innerHTML = '<p style="padding:12px;color:var(--text-dim)">No answers recorded.</p>';
    return;
  }
  answers.forEach((a) => {
    const div = document.createElement('div');
    div.className = `session-answer ${a.correct ? 'answer-correct' : 'answer-wrong'}`;
    div.innerHTML = `
      <span class="answer-icon">${a.correct ? '✓' : '✗'}</span>
      <div class="answer-body">
        <div class="answer-q">${escapeHtml(a.questionText)}</div>
        <div class="answer-detail">Chose <strong>${a.chosen}</strong> · Correct: <strong>${a.correctAnswer}</strong></div>
      </div>`;
    container.appendChild(div);
  });
}

// ============================================================
// HELPERS
// ============================================================
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let toastTimer;
function showToast(msg, type = '') {
  clearTimeout(toastTimer);
  toast.textContent = msg;
  toast.className = `toast ${type}`;
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 4000);
}

function showLoading(msg) { $('loadingText').textContent = msg; loadingOverlay.classList.remove('hidden'); }
function hideLoading()    { loadingOverlay.classList.add('hidden'); }
