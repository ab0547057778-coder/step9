const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const bodyParser = require('body-parser');
const { Low, JSONFile } = require('lowdb');
const { nanoid } = require('nanoid');
const path = require('path');

const app = express();
app.use(helmet());
app.use(bodyParser.json());

// Configure CORS: allow your frontend origin only (replace with your domain)
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5500';
app.use(cors({ origin: FRONTEND_ORIGIN }));

// Simple JSON DB using lowdb
const file = path.join(__dirname, 'db.json');
const adapter = new JSONFile(file);
const db = new Low(adapter);

async function initDB() {
  await db.read();
  db.data = db.data || { leaderboard: [] };
  await db.write();
}
initDB();

// GET leaderboard (top N)
app.get('/api/leaderboard', async (req, res) => {
  await db.read();
  const limit = Math.min(50, parseInt(req.query.limit || '20', 10));
  const list = (db.data.leaderboard || []).slice().sort((a,b) => (b.xp||0) - (a.xp||0));
  res.json(list.slice(0, limit));
});

// POST score (upsert by userId or name)
app.post('/api/score', async (req, res) => {
  const { userId, name, xp, level } = req.body || {};
  if (!name || typeof xp !== 'number') return res.status(400).json({ error: 'Invalid payload' });

  await db.read();
  db.data.leaderboard = db.data.leaderboard || [];

  // Basic anti-cheat: require a token in header (set on frontend env) — simple protection
  const token = req.get('x-api-key') || '';
  if (process.env.API_KEY && token !== process.env.API_KEY) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Upsert by userId if provided, else by name
  let existing = null;
  if (userId) existing = db.data.leaderboard.find(u => u.userId === userId);
  if (!existing) existing = db.data.leaderboard.find(u => u.name === name);

  if (existing) {
    existing.xp = Math.max(existing.xp || 0, xp);
    existing.level = Math.max(existing.level || 1, level || existing.level);
    existing.updatedAt = new Date().toISOString();
  } else {
    db.data.leaderboard.push({
      id: nanoid(),
      userId: userId || null,
      name,
      xp: xp || 0,
      level: level || 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  }

  await db.write();
  res.json({ ok: true });
});

// Serve static frontend if you want single deploy (optional)
app.use(express.static(path.join(__dirname, 'public')));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server running on ${PORT}`));
/* ================= QUESTION ANIMATION ================= */
function animateQuestion() {
  const el = document.getElementById("question-text");
  el.classList.remove("fade-up");
  void el.offsetWidth;
  el.classList.add("fade-up");
}

/* ================= COMBO POPUP ================= */
function showCombo(text) {
  const div = document.createElement("div");
  div.className = "combo-popup";
  div.innerText = text;
  document.body.appendChild(div);
  setTimeout(() => div.remove(), 1000);
}

/* ================= BACKGROUND FLASH ================= */
function flashCorrect() {
  document.body.style.background = "#020617";
  setTimeout(() => {
    document.body.style.background = "";
  }, 200);
}

/* ================= BUTTON FEEDBACK ================= */
function handleAnswerUI(buttons, correctIndex, selectedIndex) {
  buttons.forEach(btn => btn.disabled = true);

  if (selectedIndex === correctIndex) {
    buttons[selectedIndex].classList.add("correct");
    flashCorrect();
    showCombo("🔥 +XP");
  } else {
    buttons[selectedIndex].classList.add("wrong");
    buttons[correctIndex].classList.add("correct");
  }
}