// ============================================================
// FRM Part 1 Question Bank — Frontend App
// ============================================================

const API = '';

// --- FRM Curriculum Chapters ---
const FRM_CHAPTERS = {
  'Foundations of Risk Management': [
    'Ch 1: The Building Blocks of Risk Management',
    'Ch 2: How Do Firms Manage Financial Risk?',
    'Ch 3: The Governance of Risk Management',
    'Ch 4: Credit Risk Transfer Mechanisms',
    'Ch 5: Modern Portfolio Theory and the Capital Asset Pricing Model',
    'Ch 6: The Arbitrage Pricing Theory and Multifactor Models of Risk and Return',
    'Ch 7: Principles for Effective Data Aggregation and Risk Reporting',
    'Ch 8: Enterprise Risk Management and Future Trends',
    'Ch 9: Learning from Financial Disasters',
    'Ch 10: Anatomy of the Great Financial Crisis of 2007-2009',
    'Ch 11: GARP Code of Conduct',
  ],
  'Quantitative Analysis': [
    'Ch 1: Fundamentals of Probability',
    'Ch 2: Random Variables',
    'Ch 3: Common Univariate Random Variables',
    'Ch 4: Multivariate Random Variables',
    'Ch 5: Sample Moments',
    'Ch 6: Hypothesis Testing',
    'Ch 7: Linear Regression',
    'Ch 8: Regression with Multiple Explanatory Variables',
    'Ch 9: Regression Diagnostics',
    'Ch 10: Stationary Time Series',
    'Ch 11: Non-Stationary Time Series',
    'Ch 12: Measuring Returns, Volatility, and Correlation',
    'Ch 13: Simulation and Bootstrapping',
    'Ch 14: Machine-Learning Methods',
    'Ch 15: Machine Learning and Prediction',
  ],
  'Financial Markets and Products': [
    'Ch 1: Banks',
    'Ch 2: Insurance Companies and Pension Plans',
    'Ch 3: Fund Management',
    'Ch 4: Introduction to Derivatives',
    'Ch 5: Exchanges and OTC Markets',
    'Ch 6: Central Clearing',
    'Ch 7: Futures Markets',
    'Ch 8: Using Futures for Hedging',
    'Ch 9: Foreign Exchange Markets',
    'Ch 10: Pricing Financial Forwards and Futures',
    'Ch 11: Commodity Forwards and Futures',
    'Ch 12: Options Markets',
    'Ch 13: Properties of Options',
    'Ch 14: Trading Strategies',
    'Ch 15: Exotic Options',
    'Ch 16: Properties of Interest Rates',
    'Ch 17: Corporate Bonds',
    'Ch 18: Mortgages and Mortgage-Backed Securities',
    'Ch 19: Interest Rate Futures',
    'Ch 20: Swaps',
  ],
  'Valuation and Risk Models': [
    'Ch 1: Measures of Financial Risk',
    'Ch 2: Calculating and Applying VaR',
    'Ch 3: Measuring and Monitoring Volatility',
    'Ch 4: External and Internal Credit Ratings',
    'Ch 5: Country Risk: Determinants, Measures, and Implications',
    'Ch 6: Measuring Credit Risk',
    'Ch 7: Operational Risk',
    'Ch 8: Stress Testing',
    'Ch 9: Pricing Conventions, Discounting, and Arbitrage',
    'Ch 10: Interest Rates',
    'Ch 11: Bond Yields and Return Calculations',
    'Ch 12: Applying Duration, Convexity, and DV01',
    'Ch 13: Modeling Non-Parallel Term Structure Shifts and Hedging',
    'Ch 14: Binomial Trees',
    'Ch 15: The Black-Scholes-Merton Model',
    'Ch 16: Option Sensitivity Measures: The "Greeks"',
  ],
};

// --- State ---
let state = {
  allQuestions: [],
  currentTopic: 'All',
  bankFilter: 'all',   // 'all' | 'wrong' | 'right'
  bankChapter: '',     // '' = all chapters, or specific chapter string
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
const setupChapterSelect = $('setupChapterSelect');
const setupChapterRow    = $('setupChapterRow');
const bankChapterSelect  = $('bankChapterSelect');
const bankChapterRow     = $('bankChapterRow');
const quizLengthSelect   = $('quizLengthSelect');
const setupBankInfo      = $('setupBankInfo');
const changeTopicBtn     = $('changeTopicBtn');
const skipBtn            = $('skipBtn');
const nextBtn            = $('nextBtn');
const retryBtn           = $('retryBtn');
const newQuizBtn         = $('newQuizBtn');
const filterBtns         = document.querySelectorAll('.filter-btn');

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
    state.bankChapter = '';
    session.topic = state.currentTopic;
    syncSetupTopicBtn(state.currentTopic);
    updateChapterSelect(state.currentTopic);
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
    state.bankChapter = '';
    session.topic = state.currentTopic;
    syncSidebarTopic(state.currentTopic);
    updateChapterSelect(state.currentTopic);
    updateSetupBankInfo();
  });
});

function syncSetupTopicBtn(topic) {
  setupTopicBtns.forEach((b) => b.classList.toggle('active', b.dataset.topic === topic));
}
function syncSidebarTopic(topic) {
  topicItems.forEach((item) => item.classList.toggle('active', item.dataset.topic === topic));
}

// Populate chapter dropdowns based on selected topic
function updateChapterSelect(topic) {
  const chapters = FRM_CHAPTERS[topic] || [];

  // Generate chapter select (for AI generation)
  if (chapters.length === 0) {
    setupChapterRow.classList.add('hidden');
    setupChapterSelect.value = '';
  } else {
    setupChapterRow.classList.remove('hidden');
    setupChapterSelect.innerHTML = '<option value="">All chapters (random mix)</option>';
    chapters.forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch;
      opt.textContent = ch;
      setupChapterSelect.appendChild(opt);
    });
  }

  // Bank chapter filter select
  if (chapters.length === 0) {
    bankChapterRow.classList.add('hidden');
    bankChapterSelect.value = '';
    state.bankChapter = '';
  } else {
    bankChapterRow.classList.remove('hidden');
    bankChapterSelect.innerHTML = '<option value="">All chapters</option>';
    chapters.forEach((ch) => {
      const opt = document.createElement('option');
      opt.value = ch;
      opt.textContent = ch;
      bankChapterSelect.appendChild(opt);
    });
  }
}

// Return bank questions filtered by topic, chapter, AND the active filter (all/wrong/right)
function getFilteredBankQuestions() {
  let qs = questionsForTopic(state.currentTopic);
  if (state.bankChapter) {
    qs = qs.filter((q) => (q.subtopic || '') === state.bankChapter);
  }
  if (state.bankFilter === 'wrong') {
    qs = qs.filter((q) => state.progress[q.id]?.lastCorrect === false);
  } else if (state.bankFilter === 'right') {
    qs = qs.filter((q) => state.progress[q.id]?.lastCorrect === true);
  }
  return qs;
}

function updateSetupBankInfo() {
  const qs = getFilteredBankQuestions();
  const count = qs.length;
  const filterLabel = state.bankFilter === 'wrong' ? ', got wrong' : state.bankFilter === 'right' ? ', got right' : '';
  const chapterLabel = state.bankChapter ? ` · ${state.bankChapter}` : '';
  if (count === 0) {
    const hasAny = questionsForTopic(state.currentTopic).length > 0;
    setupBankInfo.textContent = hasAny
      ? 'No questions match this filter — try adjusting chapter or result filter'
      : 'No questions in bank for this topic yet — generate some below';
    startFromBankBtn.disabled = true;
  } else {
    setupBankInfo.textContent = `${count} question${count === 1 ? '' : 's'} available${chapterLabel}${filterLabel}`;
    startFromBankBtn.disabled = false;
  }
}

bankChapterSelect.addEventListener('change', () => {
  state.bankChapter = bankChapterSelect.value;
  updateSetupBankInfo();
});

// Filter buttons
filterBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    filterBtns.forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.bankFilter = btn.dataset.filter;
    updateSetupBankInfo();
  });
});

// Start from bank
startFromBankBtn.addEventListener('click', () => {
  const qs = getFilteredBankQuestions();
  if (qs.length === 0) return;
  const lengthVal = quizLengthSelect.value;
  const length = lengthVal === 'all' ? qs.length : Math.min(parseInt(lengthVal), qs.length);
  beginQuiz(qs, length);
});

// Generate & Start
generateStartBtn.addEventListener('click', async () => {
  const topic = state.currentTopic === 'All' ? 'Foundations of Risk Management' : state.currentTopic;
  const count = parseInt(setupGenerateCount.value);
  const chapter = setupChapterSelect.value || null;
  const label = chapter ? `"${chapter}"` : `"${topic}"`;
  showLoading(`Generating ${count} questions on ${label} via Claude...`);
  try {
    const res = await fetch(`${API}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic, count, chapter }),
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
  state.progress[q.id].lastCorrect = isCorrect;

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

changeTopicBtn.addEventListener('click', () => {
  if (!confirm('Abandon this quiz? Your answers so far will still be counted.')) return;
  showPhase('setup');
  updateSetupBankInfo();
});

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
      await Promise.all([loadProgress(), loadAllQuestions()]);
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
function renderStats() {
  const grid = $('statsGrid');
  grid.innerHTML = '';

  const entries = Object.entries(state.progress); // [[id, {attempts, correct}], ...]
  const totalAttempts = entries.reduce((s, [, e]) => s + e.attempts, 0);
  const totalCorrect  = entries.reduce((s, [, e]) => s + e.correct, 0);
  const totalWrong    = totalAttempts - totalCorrect;
  const overallPct    = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  // ── Summary cards ──────────────────────────────────────────
  const summaryRow = document.createElement('div');
  summaryRow.className = 'stats-summary';
  summaryRow.innerHTML = `
    <div class="stat-card">
      <div class="stat-card-count">${totalAttempts}</div>
      <div class="stat-card-label">Total Answered</div>
    </div>
    <div class="stat-card stat-card-good">
      <div class="stat-card-count">${totalCorrect}</div>
      <div class="stat-card-label">Correct</div>
    </div>
    <div class="stat-card stat-card-bad">
      <div class="stat-card-count">${totalWrong}</div>
      <div class="stat-card-label">Wrong</div>
    </div>
    <div class="stat-card">
      <div class="stat-card-count">${totalAttempts > 0 ? overallPct + '%' : '—'}</div>
      <div class="stat-card-label">Overall Accuracy</div>
    </div>`;
  grid.appendChild(summaryRow);

  if (totalAttempts === 0 || state.allQuestions.length === 0) {
    const empty = document.createElement('p');
    empty.style.cssText = 'color:var(--text-dim);margin-top:24px;font-size:13px';
    empty.textContent = 'No questions answered yet. Complete a quiz to see detailed stats.';
    grid.appendChild(empty);
    return;
  }

  // Build question map
  const qMap = {};
  state.allQuestions.forEach((q) => (qMap[q.id] = q));

  // Aggregate per-topic and per-subtopic
  const topicStats    = {}; // topic   -> { attempts, correct }
  const subtopicStats = {}; // key     -> { attempts, correct, topic, subtopic }

  entries.forEach(([id, prog]) => {
    const q = qMap[id];
    if (!q) return;
    const t  = q.topic    || 'Unknown';
    const st = q.subtopic || 'General';

    if (!topicStats[t]) topicStats[t] = { attempts: 0, correct: 0 };
    topicStats[t].attempts += prog.attempts;
    topicStats[t].correct  += prog.correct;

    const key = `${t}::${st}`;
    if (!subtopicStats[key]) subtopicStats[key] = { attempts: 0, correct: 0, topic: t, subtopic: st };
    subtopicStats[key].attempts += prog.attempts;
    subtopicStats[key].correct  += prog.correct;
  });

  // ── Topic breakdown cards ─────────────────────────────────
  const topicOrder = [
    'Foundations of Risk Management',
    'Quantitative Analysis',
    'Financial Markets and Products',
    'Valuation and Risk Models',
  ];
  const topicShortName = {
    'Foundations of Risk Management':  'Foundations',
    'Quantitative Analysis':           'Quantitative',
    'Financial Markets and Products':  'Markets & Products',
    'Valuation and Risk Models':       'Valuation',
  };

  const topicsDiv = document.createElement('div');
  topicsDiv.className = 'stats-topics';

  topicOrder.forEach((topic) => {
    const s = topicStats[topic];
    if (!s) return;
    const pct  = s.attempts > 0 ? Math.round((s.correct / s.attempts) * 100) : 0;
    const card = document.createElement('div');
    card.className = 'stat-topic-card';
    card.innerHTML = `
      <div class="stat-topic-header">
        <span class="stat-topic-name">${topicShortName[topic] || topic}</span>
        <span class="stat-topic-pct ${pct >= 60 ? 'pct-good' : 'pct-bad'}">${pct}%</span>
      </div>
      <div class="stat-topic-bar">
        <div class="stat-topic-fill ${pct >= 60 ? 'fill-good' : 'fill-bad'}" style="width:${pct}%"></div>
      </div>
      <div class="stat-topic-detail">${s.correct} correct / ${s.attempts} answered</div>`;
    topicsDiv.appendChild(card);
  });

  if (topicsDiv.children.length > 0) grid.appendChild(topicsDiv);

  // ── Module tables (subtopics with ≥ 2 attempts) ───────────
  const moduleEntries = Object.values(subtopicStats).filter((s) => s.attempts >= 2);
  if (moduleEntries.length === 0) return;

  const byAccDesc = [...moduleEntries].sort((a, b) => (b.correct / b.attempts) - (a.correct / a.attempts));
  const byAccAsc  = [...moduleEntries].sort((a, b) => (a.correct / a.attempts) - (b.correct / b.attempts));
  const strongest = byAccDesc.slice(0, 5);
  const weakest   = byAccAsc.slice(0, 5);

  const modulesDiv = document.createElement('div');
  modulesDiv.className = 'stats-modules';

  const makeModuleTable = (title, items) => {
    const section = document.createElement('div');
    section.className = 'stats-module-section';
    section.innerHTML = `<h3 class="stats-section-title">${title}</h3>`;
    items.forEach((s, i) => {
      const pct = Math.round((s.correct / s.attempts) * 100);
      const row = document.createElement('div');
      row.className = 'stats-module-row';
      row.innerHTML = `
        <span class="stats-module-rank">${i + 1}</span>
        <div class="stats-module-info">
          <div class="stats-module-name">${escapeHtml(s.subtopic)}</div>
          <div class="stats-module-topic">${escapeHtml(s.topic)}</div>
        </div>
        <div class="stats-module-right">
          <span class="stats-module-pct ${pct >= 60 ? 'pct-good' : 'pct-bad'}">${pct}%</span>
          <span class="stats-module-detail">${s.correct}/${s.attempts}</span>
        </div>`;
      section.appendChild(row);
    });
    return section;
  };

  modulesDiv.appendChild(makeModuleTable('Strongest Modules', strongest));
  modulesDiv.appendChild(makeModuleTable('Weakest Modules',   weakest));
  grid.appendChild(modulesDiv);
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
