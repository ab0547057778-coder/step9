/* ============================================================
   STEP AI – ULTRA JS ENGINE X115
   Complete front-end core for:
   - Themes, XP, Levels, Streaks
   - Quiz engine (load from questions.json or LocalStorage)
   - Admin helpers (add, import, export)
   - UI updates, popups, sounds, animations
   - Caching, graceful fallback, performance-minded
   Version: X115
   ============================================================ */

/* ===========================
   Lightweight DOM Helpers
=========================== */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from((ctx || document).querySelectorAll(sel));
const el = (tag, props = {}, children = []) => {
  const node = document.createElement(tag);
  Object.entries(props).forEach(([k, v]) => {
    if (k === "class") node.className = v;
    else if (k === "style") Object.assign(node.style, v);
    else node.setAttribute(k, v);
  });
  (Array.isArray(children) ? children : [children]).forEach(c => {
    if (typeof c === "string") node.appendChild(document.createTextNode(c));
    else if (c) node.appendChild(c);
  });
  return node;
};

/* ===========================
   CONFIG & CONSTANTS
=========================== */
const STORAGE = {
  QUESTIONS: "stepAI_questions",
  XP: "stepAI_xp",
  LEVEL: "stepAI_level",
  STREAK: "stepAI_streak",
  LAST_DAY: "stepAI_lastDay",
  NAME: "stepAI_name",
  THEME: "stepAI_theme",
  SOUND: "stepAI_sound",
  ANIM: "stepAI_anim"
};

const DEFAULT_XP_PER_QUESTION = 6;
const XP_BASE = 100;
const XP_GROWTH = 1.35;

/* ===========================
   THEME ENGINE (EXTENDED)
=========================== */
const THEMES = {
  ultra: {
    name: "Ultra AMOLED",
    "--bg-main": "#000000",
    "--bg-card": "rgba(15,23,42,0.92)",
    "--text-main": "#e5e7eb",
    "--muted": "#9ca3af",
    "--accent": "#6366f1",
    "--accent-2": "#22c55e"
  },
  neon: {
    name: "Cyber Neon",
    "--bg-main": "#020617",
    "--bg-card": "linear-gradient(135deg, rgba(0,255,255,0.04), rgba(129,140,248,0.04))",
    "--text-main": "#e0faff",
    "--muted": "#9fe9ff",
    "--accent": "#00eaff",
    "--accent-2": "#a855f7"
  },
  glass: {
    name: "Apple Glass",
    "--bg-main": "#f5f5f7",
    "--bg-card": "rgba(255,255,255,0.6)",
    "--text-main": "#111827",
    "--muted": "#6b7280",
    "--accent": "#007aff",
    "--accent-2": "#34c759"
  },
  purple: {
    name: "Royal Purple",
    "--bg-main": "#0a021f",
    "--bg-card": "rgba(88,28,135,0.35)",
    "--text-main": "#f3e8ff",
    "--muted": "#d6c6ff",
    "--accent": "#a855f7",
    "--accent-2": "#f97316"
  },
  ocean: {
    name: "Ocean Blue",
    "--bg-main": "#00111f",
    "--bg-card": "rgba(14,165,233,0.18)",
    "--text-main": "#dff6ff",
    "--muted": "#9fd8ff",
    "--accent": "#38bdf8",
    "--accent-2": "#06b6d4"
  },
  light: {
    name: "Light Mode Pro",
    "--bg-main": "#ffffff",
    "--bg-card": "#f1f5f9",
    "--text-main": "#111827",
    "--muted": "#6b7280",
    "--accent": "#3b82f6",
    "--accent-2": "#10b981"
  }
};

function applyTheme(key) {
  const theme = THEMES[key];
  if (!theme) return;
  Object.keys(theme).forEach(k => document.documentElement.style.setProperty(k, theme[k]));
  localStorage.setItem(STORAGE.THEME, key);
  // mark active card if present
  $$(".theme-card").forEach(c => c.classList.toggle("active", c.dataset.theme === key));
}

(function initTheme() {
  const saved = localStorage.getItem(STORAGE.THEME) || "ultra";
  applyTheme(saved);
})();

/* ===========================
   SOUND (optional external files)
   - If you don't have files, sounds are optional
=========================== */
const SOUND_FILES = {
  correct: "sounds/correct.mp3",
  wrong: "sounds/wrong.mp3",
  click: "sounds/click.mp3",
  level: "sounds/levelup.mp3"
};

function soundEnabled() {
  return localStorage.getItem(STORAGE.SOUND) !== "off";
}

function playSound(name) {
  if (!soundEnabled()) return;
  const src = SOUND_FILES[name];
  if (!src) return;
  try {
    const a = new Audio(src);
    a.volume = 0.9;
    a.play().catch(() => {});
  } catch (e) {}
}

/* ===========================
   XP / LEVEL / STREAK SYSTEM
=========================== */
function xpNeededFor(level) {
  return Math.round(XP_BASE * Math.pow(XP_GROWTH, Math.max(0, level - 1)));
}

function getXP() {
  return parseInt(localStorage.getItem(STORAGE.XP) || "0", 10);
}
function getLevel() {
  return parseInt(localStorage.getItem(STORAGE.LEVEL) || "1", 10);
}
function setXP(x) { localStorage.setItem(STORAGE.XP, String(Math.max(0, Math.floor(x)))); }
function setLevel(l) { localStorage.setItem(STORAGE.LEVEL, String(Math.max(1, Math.floor(l)))); }

function addXP(amount) {
  amount = Number(amount) || 0;
  let xp = getXP();
  let level = getLevel();
  xp += amount;

  let needed = xpNeededFor(level);
  let leveled = false;
  while (xp >= needed) {
    xp -= needed;
    level++;
    leveled = true;
    needed = xpNeededFor(level);
  }

  setXP(xp);
  setLevel(level);

  updateUI();

  if (leveled) {
    showPopup(`Level Up! 🎉 You reached Level ${level}`);
    playSound("level");
  } else {
    playSound("click");
  }
}

/* STREAK */
function updateStreakIfNeeded() {
  const today = new Date().toDateString();
  const last = localStorage.getItem(STORAGE.LAST_DAY);
  if (last !== today) {
    const prev = parseInt(localStorage.getItem(STORAGE.STREAK) || "0", 10);
    localStorage.setItem(STORAGE.STREAK, String(prev + 1));
    localStorage.setItem(STORAGE.LAST_DAY, today);
  }
}

/* ===========================
   POPUP / TOAST
=========================== */
function showPopup(text, opts = {}) {
  const box = el("div", { class: "popup" }, text);
  Object.assign(box.style, {
    position: "fixed",
    right: "20px",
    bottom: "20px",
    background: "var(--bg-card)",
    color: "var(--text-main)",
    padding: "10px 14px",
    borderRadius: "12px",
    border: "1px solid rgba(148,163,184,0.18)",
    boxShadow: "0 10px 30px rgba(0,0,0,0.6)",
    zIndex: 9999,
    opacity: 0,
    transform: "translateY(8px)",
    transition: "opacity 0.25s ease, transform 0.25s ease"
  });
  document.body.appendChild(box);
  requestAnimationFrame(() => {
    box.style.opacity = "1";
    box.style.transform = "translateY(0)";
  });
  setTimeout(() => {
    box.style.opacity = "0";
    box.style.transform = "translateY(8px)";
    setTimeout(() => box.remove(), 300);
  }, opts.duration || 2200);
}

/* ===========================
   QUESTIONS LOADING & CACHING
   - tries to fetch questions.json
   - falls back to localStorage
=========================== */
let QUESTIONS_CACHE = null;

async function loadQuestions() {
  if (QUESTIONS_CACHE) return QUESTIONS_CACHE;

  // Try localStorage first
  const local = localStorage.getItem(STORAGE.QUESTIONS);
  if (local) {
    try {
      QUESTIONS_CACHE = JSON.parse(local);
      return QUESTIONS_CACHE;
    } catch (e) {
      console.warn("Invalid local questions JSON, will try fetch.");
    }
  }

  // Try fetch questions.json (same origin)
  try {
    const res = await fetch("questions.json", { cache: "no-cache" });
    if (!res.ok) throw new Error("No questions.json");
    const data = await res.json();
    QUESTIONS_CACHE = Array.isArray(data) ? data : [];
    // cache to localStorage for offline
    localStorage.setItem(STORAGE.QUESTIONS, JSON.stringify(QUESTIONS_CACHE));
    return QUESTIONS_CACHE;
  } catch (err) {
    console.warn("Failed to fetch questions.json:", err);
    QUESTIONS_CACHE = Array.isArray(local) ? JSON.parse(local) : [];
    return QUESTIONS_CACHE;
  }
}

/* ===========================
   QUIZ ENGINE
   - startQuiz(section, difficulty, options)
   - supports reading passage association
=========================== */
const QUIZ_STATE = {
  questions: [],
  index: 0,
  correct: 0,
  startTime: null,
  mode: "practice" // or "quiz"
};

async function startQuiz({ section = null, difficulty = null, mode = "practice", limit = 10 } = {}) {
  const all = await loadQuestions();
  let pool = all.slice();

  if (section) pool = pool.filter(q => q.section === section);
  if (difficulty) pool = pool.filter(q => Number(q.difficulty) === Number(difficulty));
  if (!pool.length) {
    showPopup("No questions found for this filter.");
    return;
  }

  // shuffle
  pool = shuffle(pool);

  QUIZ_STATE.questions = pool.slice(0, limit);
  QUIZ_STATE.index = 0;
  QUIZ_STATE.correct = 0;
  QUIZ_STATE.startTime = Date.now();
  QUIZ_STATE.mode = mode;

  renderQuestion();
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* RENDER QUESTION (assumes a container exists) */
function renderQuestion() {
  const container = $("#quizContainer") || $("#content");
  if (!container) return;

  const q = QUIZ_STATE.questions[QUIZ_STATE.index];
  if (!q) {
    finishQuiz();
    return;
  }

  // Clear container or use dedicated area
  const qb = el("div", { class: "card question-block", id: "questionBlock" }, [
    el("div", { class: "question-label" }, `Question ${QUIZ_STATE.index + 1} / ${QUIZ_STATE.questions.length}`),
    el("h2", {}, q.question)
  ]);

  // passage if present
  if (q.passage) {
    qb.appendChild(el("div", { class: "passage-box", style: { marginTop: "12px" } }, q.passage));
  }

  // options
  const optsWrap = el("div", { style: { marginTop: "12px", display: "grid", gap: "8px" } });
  (q.options || []).forEach((opt, i) => {
    const btn = el("button", { class: "option-btn", "data-index": i }, opt);
    btn.addEventListener("click", () => handleAnswer(i, btn, q));
    optsWrap.appendChild(btn);
  });

  qb.appendChild(optsWrap);

  // hint / meta
  const meta = el("div", { style: { marginTop: "10px", display: "flex", gap: "8px", alignItems: "center" } }, [
    el("div", { class: "muted" }, `Section: ${q.section || "general"}`),
    el("div", { class: "muted" }, `Difficulty: ${q.difficulty || 1}`)
  ]);
  qb.appendChild(meta);

  // replace or append
  const existing = $("#questionBlock");
  if (existing) existing.replaceWith(qb);
  else container.prepend(qb);

  // small animation
  if (localStorage.getItem(STORAGE.ANIM) !== "off") {
    qb.style.opacity = 0;
    qb.style.transform = "translateY(6px)";
    requestAnimationFrame(() => {
      qb.style.transition = "opacity 0.28s ease, transform 0.28s ease";
      qb.style.opacity = 1;
      qb.style.transform = "translateY(0)";
    });
  }
}

/* HANDLE ANSWER */
function handleAnswer(selectedIndex, btnEl, question) {
  // disable all options
  $$(".option-btn", document).forEach(b => b.disabled = true);

  const correctIndex = Number(question.correctIndex ?? question.correctAnswer ?? 0);
  const isCorrect = selectedIndex === correctIndex;

  if (isCorrect) {
    btnEl.classList.add("correct");
    QUIZ_STATE.correct++;
    const xp = Number(question.xp || DEFAULT_XP_PER_QUESTION);
    addXP(xp);
    playSound("correct");
  } else {
    btnEl.classList.add("wrong");
    // highlight correct
    const correctBtn = $(`.option-btn[data-index="${correctIndex}"]`);
    if (correctBtn) correctBtn.classList.add("correct");
    playSound("wrong");
  }

  // show hint if exists
  if (question.hint) {
    const hintEl = el("div", { class: "muted", style: { marginTop: "8px" } }, `Hint: ${question.hint}`);
    const qb = $("#questionBlock");
    if (qb) qb.appendChild(hintEl);
  }

  // next after delay
  setTimeout(() => {
    QUIZ_STATE.index++;
    if (QUIZ_STATE.index < QUIZ_STATE.questions.length) renderQuestion();
    else finishQuiz();
  }, 900);
}

/* FINISH QUIZ */
function finishQuiz() {
  const total = QUIZ_STATE.questions.length;
  const correct = QUIZ_STATE.correct;
  const timeTaken = Math.round((Date.now() - QUIZ_STATE.startTime) / 1000);
  showPopup(`Quiz finished — ${correct}/${total} correct • ${timeTaken}s`);

  // Save stats (simple)
  const stats = JSON.parse(localStorage.getItem("stepAI_stats") || "[]");
  stats.unshift({
    date: new Date().toISOString(),
    total,
    correct,
    timeTaken,
    mode: QUIZ_STATE.mode
  });
  localStorage.setItem("stepAI_stats", JSON.stringify(stats.slice(0, 50)));

  // cleanup UI
  const qb = $("#questionBlock");
  if (qb) qb.remove();
  updateUI();
}

/* ===========================
   ADMIN HELPERS (Add / Export / Import)
=========================== */
async function addQuestionToStore(questionObj) {
  const list = await loadQuestions();
  // ensure id uniqueness
  const id = questionObj.id || `q${Date.now()}`;
  const normalized = {
    id,
    question: questionObj.question || "",
    options: questionObj.options || [],
    correctIndex: Number(questionObj.correctIndex ?? questionObj.correctAnswer ?? 0),
    section: questionObj.section || "general",
    difficulty: Number(questionObj.difficulty || 1),
    xp: Number(questionObj.xp || DEFAULT_XP_PER_QUESTION),
    hint: questionObj.hint || "",
    passage: questionObj.passage || ""
  };
  list.push(normalized);
  QUESTIONS_CACHE = list;
  localStorage.setItem(STORAGE.QUESTIONS, JSON.stringify(list));
  showPopup("Question added");
  return normalized;
}

function exportQuestions() {
  const data = JSON.stringify(QUESTIONS_CACHE || JSON.parse(localStorage.getItem(STORAGE.QUESTIONS) || "[]"), null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "questions.json";
  a.click();
  URL.revokeObjectURL(url);
}

function importQuestionsFile(file) {
  if (!file) return showPopup("No file selected");
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data)) throw new Error("Invalid format");
      QUESTIONS_CACHE = data;
      localStorage.setItem(STORAGE.QUESTIONS, JSON.stringify(data));
      showPopup("Imported questions successfully");
    } catch (err) {
      showPopup("Failed to import: invalid JSON");
    }
  };
  reader.readAsText(file);
}

/* ===========================
   UI / BOOTSTRAP
=========================== */
function updateUI() {
  // header labels
  const name = localStorage.getItem(STORAGE.NAME) || "Guest";
  const xp = getXP();
  const level = getLevel();
  if ($("#displayName")) $("#displayName").textContent = name;
  if ($("#xpLabel")) $("#xpLabel").textContent = `${xp} XP`;
  if ($("#levelLabel")) $("#levelLabel").textContent = `LVL ${level}`;
  if ($("#statXP")) $("#statXP").textContent = xp;
  if ($("#statLevel")) $("#statLevel").textContent = level;

  // xp bar if exists
  const xpBar = $("#xpBarFill");
  if (xpBar) {
    const needed = xpNeededFor(level);
    const percent = Math.min(100, Math.round((xp / needed) * 100));
    xpBar.style.width = percent + "%";
  }

  // streak
  if ($("#statStreak")) $("#statStreak").textContent = (localStorage.getItem(STORAGE.STREAK) || 0) + " days";
}

/* INIT UI bindings for settings & admin */
function initBindings() {
  // Theme cards
  $$(".theme-card").forEach(card => {
    card.addEventListener("click", () => {
      const t = card.dataset.theme;
      applyTheme(t);
    });
  });

  // toggles
  const soundToggle = $("#toggleSound");
  const animToggle = $("#toggleAnimations");
  if (soundToggle) {
    if (localStorage.getItem(STORAGE.SOUND) !== "off") soundToggle.classList.add("active");
    soundToggle.addEventListener("click", () => {
      soundToggle.classList.toggle("active");
      localStorage.setItem(STORAGE.SOUND, soundToggle.classList.contains("active") ? "on" : "off");
      playSound("click");
    });
  }
  if (animToggle) {
    if (localStorage.getItem(STORAGE.ANIM) !== "off") animToggle.classList.add("active");
    animToggle.addEventListener("click", () => {
      animToggle.classList.toggle("active");
      localStorage.setItem(STORAGE.ANIM, animToggle.classList.contains("active") ? "on" : "off");
    });
  }

  // name input
  const nameInput = $("#nameInput");
  if (nameInput) {
    nameInput.value = localStorage.getItem(STORAGE.NAME) || "";
    nameInput.addEventListener("input", (e) => {
      localStorage.setItem(STORAGE.NAME, e.target.value);
      updateUI();
    });
  }

  // reset xp
  const resetXPBtn = $("#resetXPBtn");
  if (resetXPBtn) resetXPBtn.addEventListener("click", () => {
    setXP(0);
    setLevel(1);
    updateUI();
    showPopup("XP reset");
  });

  // reset all
  const resetAllBtn = $("#resetAllBtn");
  if (resetAllBtn) resetAllBtn.addEventListener("click", () => {
    localStorage.clear();
    QUESTIONS_CACHE = null;
    updateUI();
    showPopup("All progress cleared");
    setTimeout(() => location.reload(), 600);
  });

  // admin add question form (if present)
  const addBtn = $("#addQuestionBtn");
  if (addBtn) {
    addBtn.addEventListener("click", async () => {
      const q = $("#questionText")?.value?.trim();
      const o1 = $("#opt1")?.value?.trim();
      const o2 = $("#opt2")?.value?.trim();
      const o3 = $("#opt3")?.value?.trim();
      const o4 = $("#opt4")?.value?.trim();
      const correct = Number($("#correctIndex")?.value || 0);
      const section = $("#section")?.value || "grammar";
      const difficulty = Number($("#difficulty")?.value || 1);
      const hint = $("#hint")?.value || "";
      const passage = $("#passage")?.value || "";

      if (!q || !o1 || !o2) return showPopup("Please fill question and at least two options");
      const obj = {
        question: q,
        options: [o1, o2, o3 || "", o4 || ""].filter(Boolean),
        correctIndex: correct,
        section,
        difficulty,
        xp: DEFAULT_XP_PER_QUESTION,
        hint,
        passage
      };
      await addQuestionToStore(obj);
      // clear inputs
      ["#questionText", "#opt1", "#opt2", "#opt3", "#opt4", "#hint", "#passage"].forEach(s => {
        const eln = $(s);
        if (eln) eln.value = "";
      });
    });
  }

  // export / import
  const exportBtn = $("#exportQuestionsBtn");
  if (exportBtn) exportBtn.addEventListener("click", exportQuestions);
  const importInput = $("#importQuestionsInput");
  if (importInput) importInput.addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) importQuestionsFile(f);
  });

  // quiz start buttons (if present)
  $$(".start-quiz-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const section = btn.dataset.section || null;
      const difficulty = btn.dataset.difficulty || null;
      startQuiz({ section, difficulty, mode: btn.dataset.mode || "quiz", limit: Number(btn.dataset.limit || 10) });
    });
  });

  // load initial UI
  updateUI();
}

/* ===========================
   LEADERBOARD (local-only simple)
   - shows top users if provided in localStorage "stepAI_leaderboard"
   - otherwise shows current user only
=========================== */
function renderLeaderboard(containerSelector = "#leaderboardBody") {
  const container = $(containerSelector);
  if (!container) return;
  container.innerHTML = "";

  const lb = JSON.parse(localStorage.getItem("stepAI_leaderboard") || "[]");
  if (!Array.isArray(lb) || lb.length === 0) {
    // show current user only
    const row = el("tr", { class: "leaderboard-row user-highlight" }, [
      el("td", {}, el("div", { class: "rank-badge" }, "—")),
      el("td", { id: "yourName" }, localStorage.getItem(STORAGE.NAME) || "You"),
      el("td", { id: "yourLevel" }, getLevel()),
      el("td", {}, el("span", { class: "xp-pill", id: "yourXP" }, `${getXP()} XP`))
    ]);
    container.appendChild(row);
    return;
  }

  // sort by xp desc
  lb.sort((a, b) => (b.xp || 0) - (a.xp || 0));
  lb.forEach((u, idx) => {
    const row = el("tr", { class: "leaderboard-row" }, [
      el("td", {}, el("div", { class: "rank-badge" }, String(idx + 1))),
      el("td", {}, u.name || `User${idx + 1}`),
      el("td", {}, String(u.level || 1)),
      el("td", {}, el("span", { class: "xp-pill" }, `${u.xp || 0} XP`))
    ]);
    container.appendChild(row);
  });
}

/* ===========================
   BOOTSTRAP ON DOM READY
=========================== */
document.addEventListener("DOMContentLoaded", async () => {
  // ensure default storage keys
  if (!localStorage.getItem(STORAGE.XP)) localStorage.setItem(STORAGE.XP, "0");
  if (!localStorage.getItem(STORAGE.LEVEL)) localStorage.setItem(STORAGE.LEVEL, "1");
  if (!localStorage.getItem(STORAGE.STREAK)) localStorage.setItem(STORAGE.STREAK, "0");

  // load questions in background
  loadQuestions().catch(() => {});

  // update streak once per day
  updateStreakIfNeeded();

  // init bindings
  initBindings();

  // render leaderboard if present
  renderLeaderboard();

  // update UI labels
  updateUI();

  // small ready popup
  setTimeout(() => showPopup("STEP AI ready"), 600);
});

/* ===========================
   EXPORTS (for console / dev)
=========================== */
window.STEP_AI = {
  addQuestionToStore,
  loadQuestions,
  startQuiz,
  exportQuestions,
  importQuestionsFile,
  applyTheme,
  addXP,
  getXP,
  getLevel,
  renderLeaderboard,
  showPopup
};

/* ===========================
   END OF FILE — X115
=========================== */
// Initialize Firebase
const firebaseConfig = {
  apiKey: "AIzaSyCfbeO70YFW-Ggo2fpHMuJd3nfzmBhczS0",
  authDomain: "step-ai9.firebaseapp.com",
  projectId: "step-ai9",
  storageBucket: "step-ai9.firebasestorage.app",
  messagingSenderId: "306434975878",
  appId: "1:306434975878:web:4263f3428d36fec9d28907",
  measurementId: "G-KG9M7WB9DL"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
async function pushScoreToFirebase() {
  const name = localStorage.getItem("stepAI_name") || "User";
  const xp = parseInt(localStorage.getItem("stepAI_xp") || "0");
  const level = parseInt(localStorage.getItem("stepAI_level") || "1");

  try {
    await db.collection("leaderboard").doc(name).set({
      name,
      xp,
      level,
      updatedAt: Date.now()
    }, { merge: true });

    console.log("Score synced to Firebase");
  } catch (err) {
    console.error("Firebase sync failed", err);
  }
}
pushScoreToFirebase();
async function loadLeaderboard() {
  const snapshot = await db.collection("leaderboard")
    .orderBy("xp", "desc")
    .limit(20)
    .get();

  const container = document.getElementById("leaderboardBody");
  container.innerHTML = "";

  snapshot.forEach(doc => {
    const u = doc.data();
    const row = `
      <tr class="leaderboard-row">
        <td><div class="rank-badge">#</div></td>
        <td>${u.name}</td>
        <td>${u.level}</td>
        <td><span class="xp-pill">${u.xp} XP</span></td>
      </tr>
    `;
    container.innerHTML += row;
  });
  let questions = [];
let current = 0;

let correct = 0;
let wrong = 0;
let streak = 0;
let xp = 0;
let totalAnswered = 0;

let timer;
let timeLeft = 30;
let isLocked = false;
let isPaused = false;
let questionStartTime = 0;

// LOAD QUESTIONS
async function loadQuestions() {
  const res = await fetch("assets/questions.json");
  const data = await res.json();

  // خليه مثل الكود القديم
  questions = data;

  showQuestion();
  startTimer();
}

// SHOW QUESTION
function showQuestion() {
  isLocked = false;
  isPaused = false;
  document.getElementById("timerToggleBtn").innerText = "Pause";

  const q = questions[current];

  document.getElementById("question-text").innerHTML = q.question;

  let html = "";
  q.options.forEach((opt, i) => {
    html += `<button class="option-btn" onclick="selectAnswer(${i})">${opt}</button>`;
  });

  document.getElementById("options-area").innerHTML = html;
  document.getElementById("questionCounter").innerHTML =
    `${current + 1} / ${questions.length}`;

  questionStartTime = Date.now();
}

// SELECT ANSWER
function selectAnswer(i) {
  if (isLocked) return;
  isLocked = true;

  const q = questions[current];
  const buttons = document.querySelectorAll(".option-btn");
  totalAnswered++;

  const isCorrect = i === q.correctIndex;

  buttons[i].classList.add(isCorrect ? "correct" : "wrong");
  if (!isCorrect) buttons[q.correctIndex].classList.add("correct");

  const answerTimeSec = (Date.now() - questionStartTime) / 1000;

  if (isCorrect) {
    correct++;
    streak++;
    xp += q.xp;
    playSound("correct");
    animateCard("correct");

    if (answerTimeSec <= 5) {
      xp += 5;
      showComboPopup("⚡ Fast Answer! +5 XP");
      playSound("bonus");
    }
  } else {
    wrong++;
    streak = 0;
    playSound("wrong");
    animateCard("wrong");
  }

  updateSidebar();
  stopTimer();

  buttons.forEach(btn => btn.disabled = true);

  setTimeout(() => nextQuestion(), isCorrect ? 200 : 500);
}

// NEXT QUESTION
function nextQuestion() {
  current++;

  if (current >= questions.length) {
    current = 0;
    correct = wrong = streak = xp = totalAnswered = 0;
  }

  timeLeft = 30;
  showQuestion();
  startTimer();
  playSound("next");
}

// TIMER
function startTimer() {
  stopTimer();
  isPaused = false;

  timer = setInterval(() => {
    if (isPaused) return;

    timeLeft--;
    document.getElementById("timerValue").innerHTML =
      timeLeft < 10 ? `00:0${timeLeft}` : `00:${timeLeft}`;

    if (timeLeft <= 0) {
      wrong++;
      streak = 0;
      updateSidebar();
      stopTimer();
      nextQuestion();
    }
  }, 1000);
}

function stopTimer() {
  clearInterval(timer);
}

function toggleTimer() {
  isPaused = !isPaused;
  document.getElementById("timerToggleBtn").innerText =
    isPaused ? "Resume" : "Pause";
}

// UPDATE UI
function updateSidebar() {
  const accuracy = totalAnswered === 0
    ? 0
    : Math.round((correct / totalAnswered) * 100);

  document.getElementById("accuracyValue").innerHTML = `${accuracy}%`;
  document.getElementById("xpValue").innerHTML = `${xp} XP`;
  document.getElementById("sessionScore").innerHTML = correct;

  document.getElementById("correctCount").innerHTML = correct;
  document.getElementById("wrongCount").innerHTML = wrong;
  document.getElementById("streakCount").innerHTML = streak;
}

// ANIMATIONS
function animateCard(type) {
  const card = document.getElementById("quizCard");
  card.classList.remove("card-correct", "card-wrong");
  void card.offsetWidth;
  card.classList.add(type === "correct" ? "card-correct" : "card-wrong");
}

function showComboPopup(text) {
  const pop = document.createElement("div");
  pop.className = "combo-popup";
  pop.innerText = text;
  document.body.appendChild(pop);
  setTimeout(() => pop.remove(), 1200);
}

// SOUND
function playSound(type) {
  let el = null;
  if (type === "correct") el = document.getElementById("sfx-correct");
  if (type === "wrong") el = document.getElementById("sfx-wrong");
  if (type === "next") el = document.getElementById("sfx-next");
  if (type === "bonus") el = document.getElementById("sfx-bonus");
  if (el) {
    el.currentTime = 0;
    el.play().catch(() => {});
  }
  
}

loadQuestions();
}
