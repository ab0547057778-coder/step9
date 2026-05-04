// =========================
// VARIABLES
// =========================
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

// =========================
// LOAD QUESTIONS
// =========================
async function loadQuestions() {
    const res = await fetch("assets/questions.json");
    const data = await res.json();

    questions = data.filter(q => q.section === "grammar");

    updateSidebar();
    showQuestion();
    startTimer();
}

// =========================
// SHOW QUESTION
// =========================
function showQuestion() {
    isLocked = false;

    const q = questions[current];

    document.getElementById("question-text").innerHTML = q.question;

    let html = "";
    q.options.forEach((opt, i) => {
        html += `
            <button class="option-btn" onclick="selectAnswer(${i})">
                ${opt}
            </button>
        `;
    });

    document.getElementById("options-area").innerHTML = html;

    document.getElementById("questionCounter").innerHTML =
        `${current + 1} / ${questions.length}`;
}

// =========================
// SELECT ANSWER — ULTRA MAX
// =========================
function selectAnswer(i) {
    if (isLocked) return;
    isLocked = true;

    const q = questions[current];
    const buttons = document.querySelectorAll(".option-btn");

    totalAnswered++;

    const isCorrect = i === q.correctIndex;

    // تلوين الإجابات
    buttons[i].classList.add(isCorrect ? "correct" : "wrong");
    if (!isCorrect) {
        buttons[q.correctIndex].classList.add("correct");
    }

    // تحديث الإحصائيات
    if (isCorrect) {
        correct++;
        streak++;
        xp += 6;
        playSound("correct");
        animateCard("correct");
        checkCombo();
    } else {
        wrong++;
        streak = 0;
        playSound("wrong");
        animateCard("wrong");
    }

    updateSidebar();
    stopTimer();

    // تعطيل الأزرار
    buttons.forEach(btn => btn.disabled = true);

    // Auto Next سريع
    setTimeout(() => {
        nextQuestion();
    }, isCorrect ? 150 : 450);
}

// =========================
// COMBO SYSTEM
// =========================
function checkCombo() {
    if (streak === 3) {
        xp += 10;
        showComboPopup("🔥 Combo x3! +10 XP");
        playSound("combo");
    }
    if (streak === 5) {
        xp += 20;
        showComboPopup("⚡ Combo x5! +20 XP");
        playSound("combo");
    }
    if (streak === 10) {
        xp += 40;
        showComboPopup("💥 Combo x10! +40 XP");
        playSound("combo");
    }
}

// =========================
// COMBO POPUP
// =========================
function showComboPopup(text) {
    const pop = document.createElement("div");
    pop.className = "combo-popup";
    pop.innerText = text;
    document.body.appendChild(pop);

    setTimeout(() => pop.remove(), 1200);
}

// =========================
// CARD ANIMATION
// =========================
function animateCard(type) {
    const card = document.getElementById("quizCard");
    card.classList.remove("card-correct", "card-wrong");

    void card.offsetWidth;

    if (type === "correct") card.classList.add("card-correct");
    else card.classList.add("card-wrong");
}

// =========================
// NEXT QUESTION
// =========================
function nextQuestion() {
    current++;

    // Perfect Run
    if (current >= questions.length) {
        if (wrong === 0) {
            xp += 50;
            showComboPopup("🏆 PERFECT RUN! +50 XP");
            playSound("perfect");
        }

        current = 0;
        correct = wrong = streak = xp = totalAnswered = 0;
    }

    timeLeft = 30;
    showQuestion();
    startTimer();
    playSound("next");
}

// =========================
// TIMER
// =========================
function startTimer() {
    stopTimer();

    timer = setInterval(() => {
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

// =========================
// UPDATE SIDEBAR + STATS
// =========================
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

    const level = Math.floor(xp / 50) + 1;
    document.getElementById("userLevelLabel").innerHTML = `LVL ${level}`;
    document.getElementById("userXpLabel").innerHTML = `· ${xp} XP`;
}

// =========================
// SOUND SYSTEM
// =========================
function playSound(type) {
    console.log("SFX:", type);
}
