const questions = [
  ["هدف‌گذاری", "هنگام تعیین اهداف کاری، با کارکنان درباره اهداف و انتظارات به توافق می‌رسم."],
  ["هدف‌گذاری", "اهداف فردی را با اهداف تیم و سازمان هماهنگ می‌کنم."],
  ["هدف‌گذاری", "با تغییر اولویت‌ها، اهداف قبلی را بازبینی می‌کنم."],
  ["ارتباطات", "کارکنان می‌توانند به‌راحتی درباره مشکلات کاری با من گفت‌وگو کنند."],
  ["ارتباطات", "پیش از تصمیم‌گیری درباره عملکرد کارکنان، به دیدگاه آن‌ها گوش می‌دهم."],
  ["ارتباطات", "تغییرات و تصمیم‌های مؤثر بر کار کارکنان را برایشان توضیح می‌دهم."],
  ["بازخورد", "برای اصلاح عملکرد، منتظر جلسات رسمی ارزیابی نمی‌مانم."],
  ["بازخورد", "هنگام بازخورد دادن، به رفتارها و نتایج مشخص اشاره می‌کنم، نه شخصیت افراد."],
  ["بازخورد", "علاوه بر مشکلات، عملکرد مثبت کارکنان را هم بازخورد می‌دهم."],
  ["مربی‌گری", "به کارکنان کمک می‌کنم برای موانع کاری راه‌حل پیدا کنند."],
  ["مربی‌گری", "از کارکنان می‌خواهم پیش از دریافت راه‌حل از من، پیشنهادهای خودشان را مطرح کنند."],
  ["مربی‌گری", "برای یادگیری و تمرین مهارت‌ها فرصت فراهم می‌کنم."],
  ["پیامدهای عملکرد", "عملکرد فراتر از انتظار کارکنان را به رسمیت می‌شناسم."],
  ["پیامدهای عملکرد", "در تشویق کارکنان به نتایج واقعی عملکرد توجه می‌کنم."],
  ["پیامدهای عملکرد", "در صورت تداوم عملکرد نامطلوب، اقدامات بعدی را شفاف و منصفانه مشخص می‌کنم."],
  ["انتظارات و پایش", "معیارهای کیفیت و دقت کار را از ابتدا روشن می‌کنم."],
  ["انتظارات و پایش", "پیشرفت و نتایج عملکرد کارکنان را پیگیری می‌کنم."],
  ["انتظارات و پایش", "کارکنان را از تغییر انتظارات، مهلت‌ها و مشکلات کاری مطلع می‌کنم."]
];

const options = ["تقریباً هرگز", "به‌ندرت", "گاهی", "اغلب", "تقریباً همیشه"];
const dimensionsEn = [
  "Goal Setting",
  "Communication",
  "Feedback",
  "Coaching",
  "Performance Consequences",
  "Expectations & Monitoring"
];

const answers = Array(18).fill(null);
let current = 0;
let resultData = null;
let logoImg = null;

const $ = (id) => document.getElementById(id);

function loadLogo() {
  return new Promise((resolve) => {
    if (logoImg && logoImg.complete) return resolve(logoImg);
    const img = new Image();
    img.onload = () => {
      logoImg = img;
      resolve(img);
    };
    img.onerror = () => resolve(null);
    img.src = "/assets/workwise-logo.png";
  });
}

function show(id) {
  ["welcome", "quiz", "review", "loading", "result"].forEach((s) => {
    $(s).classList.toggle("hidden", s !== id);
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderQuestion() {
  const [dimension, text] = questions[current];
  $("dimensionName").textContent = dimension;
  $("progressText").textContent = `سؤال ${current + 1} از ۱۸`;
  $("progressBar").style.width = `${((current + 1) / 18) * 100}%`;
  $("questionNumber").textContent = `سؤال ${current + 1}`;
  $("questionText").textContent = text;
  $("quizError").classList.add("hidden");

  const container = $("options");
  container.innerHTML = "";
  options.forEach((label, idx) => {
    const val = idx + 1;
    const el = document.createElement("label");
    el.className = "option" + (answers[current] === val ? " selected" : "");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "answer";
    input.value = String(val);
    input.checked = answers[current] === val;
    const span = document.createElement("span");
    span.textContent = label;
    el.appendChild(input);
    el.appendChild(span);
    el.addEventListener("click", () => {
      answers[current] = val;
      renderQuestion();
    });
    container.appendChild(el);
  });

  $("prevBtn").disabled = current === 0;
  $("nextBtn").disabled = answers[current] === null;
  $("nextBtn").textContent = current === 17 ? "مرور پاسخ‌ها" : "سؤال بعدی";
}

function renderReview() {
  const list = $("reviewList");
  list.innerHTML = "";
  questions.forEach(([dim, text], idx) => {
    const row = document.createElement("div");
    row.className = "review-item";
    const qDiv = document.createElement("div");
    qDiv.className = "review-q";
    qDiv.textContent = `${idx + 1}. (${dim}) ${text}`;
    const aDiv = document.createElement("div");
    aDiv.className = "review-a";
    aDiv.textContent = answers[idx] ? options[answers[idx] - 1] : "بی‌پاسخ";
    const editBtn = document.createElement("button");
    editBtn.className = "review-edit";
    editBtn.textContent = "ویرایش";
    editBtn.onclick = () => {
      current = idx;
      show("quiz");
      renderQuestion();
    };
    row.appendChild(qDiv);
    row.appendChild(aDiv);
    row.appendChild(editBtn);
    list.appendChild(row);
  });
}

async function submitAssessment() {
  show("loading");
  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطا در ارتباط با سرور.");
    resultData = data;
    renderResult();
    await loadLogo();
    drawCard();
    show("result");
  } catch (err) {
    show("quiz");
    renderQuestion();
    $("quizError").textContent = err.message || "خطا در دریافت گزارش. لطفاً دوباره تلاش کنید.";
    $("quizError").classList.remove("hidden");
  }
}

function renderResult() {
  const { scores, analysis, warning, disclaimer } = resultData;
  $("resultTitle").textContent = analysis.title;
  $("resultReport").textContent = analysis.report;

  if (warning) {
    $("apiWarning").textContent = warning;
    $("apiWarning").classList.remove("hidden");
    $("retryAiBtn").classList.remove("hidden");
  } else {
    $("apiWarning").classList.add("hidden");
    $("retryAiBtn").classList.add("hidden");
  }

  const scoreList = $("scoreList");
  scoreList.innerHTML = "";
  scores.forEach((s) => {
    const row = document.createElement("div");
    row.className = "score-row";
    row.innerHTML = `<span>${s.label}</span><div class="score-track"><div class="score-fill" style="width:${s.score}%"></div></div><span class="score-value">${s.score}/100</span>`;
    scoreList.appendChild(row);
  });

  $("strengths").innerHTML = "";
  (analysis.strengths || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    $("strengths").appendChild(li);
  });

  $("development").innerHTML = "";
  (analysis.development || []).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    $("development").appendChild(li);
  });

  $("insightText").textContent = analysis.insight;
  $("disclaimer").textContent = disclaimer;
  $("cardStatus").textContent = "کارت نتایج انگلیسی آماده دانلود است.";
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = String(text || "").trim().split(/\s+/);
  let line = "";
  let lineCount = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = words[i];
      y += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

function drawCard() {
  const canvas = $("resultCanvas");
  const ctx = canvas.getContext("2d");
  const { scores, analysis } = resultData;

  const W = 1600;
  const H = 2000;
  const C = {
    navy: "#00183D",
    gold: "#FFC629",
    blue: "#0078B9",
    blueGray: "#C7D4DD",
    warmWhite: "#FAFAF6",
    deep: "#123F65"
  };

  // Background
  ctx.fillStyle = C.warmWhite;
  ctx.fillRect(0, 0, W, H);

  // Top accent bar
  ctx.fillStyle = C.navy;
  ctx.fillRect(0, 0, W, 22);
  ctx.fillStyle = C.gold;
  ctx.fillRect(0, 22, W, 6);

  // Header branding
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = C.blue;
  ctx.font = "700 26px Arial, sans-serif";
  ctx.fillText("WORKWISE  ·  PERFORMANCE MANAGEMENT ASSESSMENT", W / 2, 108);

  // Profile Title
  ctx.fillStyle = C.navy;
  ctx.font = "700 58px Arial, sans-serif";
  wrapText(ctx, analysis.titleEn || "Performance Management Profile", W / 2, 194, 1320, 70, 2);

  // Radar Chart (0-100 scale, 6 axes)
  const cx = W / 2;
  const cy = 770;
  const R = 360;
  const n = 6;

  const getPt = (radius, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  };

  // Grid rings: 20, 40, 60, 80, 100
  [20, 40, 60, 80, 100].forEach((val) => {
    const r = (R * val) / 100;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const [x, y] = getPt(r, i);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = C.blueGray;
    ctx.lineWidth = val === 100 ? 3 : 2;
    ctx.stroke();

    // Scale label along top axis
    ctx.fillStyle = C.deep;
    ctx.font = "600 21px Arial, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(val), cx - 12, cy - r + 7);
  });

  // 0 label
  ctx.fillStyle = C.deep;
  ctx.font = "600 20px Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("0", cx - 12, cy + 7);

  // Axes spokes
  for (let i = 0; i < n; i++) {
    const [x, y] = getPt(R, i);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(x, y);
    ctx.strokeStyle = C.blueGray;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Data polygon
  ctx.beginPath();
  scores.forEach((s, i) => {
    const r = (R * s.score) / 100;
    const [x, y] = getPt(r, i);
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = "rgba(0, 120, 185, 0.28)";
  ctx.fill();
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Vertices
  scores.forEach((s, i) => {
    const r = (R * s.score) / 100;
    const [x, y] = getPt(r, i);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = C.gold;
    ctx.fill();
    ctx.strokeStyle = C.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
  });

  // Axis labels + numeric scores
  const labelOffsets = [
    { dx: 0, dy: -46, align: "center" },
    { dx: 36, dy: -6, align: "left" },
    { dx: 36, dy: 20, align: "left" },
    { dx: 0, dy: 58, align: "center" },
    { dx: -36, dy: 20, align: "right" },
    { dx: -36, dy: -6, align: "right" }
  ];

  scores.forEach((s, i) => {
    const [px, py] = getPt(R, i);
    const off = labelOffsets[i];
    ctx.textAlign = off.align;
    ctx.fillStyle = C.navy;
    ctx.font = "700 28px Arial, sans-serif";
    const name = dimensionsEn[i];
    if (name === "Performance Consequences") {
      ctx.fillText("Performance", px + off.dx, py + off.dy - 14);
      ctx.fillText(`Consequences (${s.score})`, px + off.dx, py + off.dy + 18);
    } else if (name === "Expectations & Monitoring") {
      ctx.fillText("Expectations &", px + off.dx, py + off.dy - 14);
      ctx.fillText(`Monitoring (${s.score})`, px + off.dx, py + off.dy + 18);
    } else {
      ctx.fillText(`${name} (${s.score})`, px + off.dx, py + off.dy);
    }
  });

  // Summary boxes
  const boxTop = 1280;
  const colW = 660;
  const leftX = 110;
  const rightX = 830;

  // Strengths box
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = C.blueGray;
  ctx.lineWidth = 2;
  ctx.fillRect(leftX, boxTop, colW, 170);
  ctx.strokeRect(leftX, boxTop, colW, 170);
  ctx.fillStyle = C.blue;
  ctx.fillRect(leftX, boxTop, 10, 170);

  ctx.textAlign = "left";
  ctx.fillStyle = C.navy;
  ctx.font = "700 24px Arial, sans-serif";
  ctx.fillText("TOP STRENGTHS", leftX + 34, boxTop + 52);
  ctx.fillStyle = C.deep;
  ctx.font = "600 26px Arial, sans-serif";
  wrapText(ctx, (analysis.strengthsEn || []).join("  ·  "), leftX + 34, boxTop + 104, colW - 60, 34, 2);

  // Development Areas box
  ctx.fillStyle = "#FFFFFF";
  ctx.strokeStyle = C.blueGray;
  ctx.fillRect(rightX, boxTop, colW, 170);
  ctx.strokeRect(rightX, boxTop, colW, 170);
  ctx.fillStyle = C.gold;
  ctx.fillRect(rightX, boxTop, 10, 170);

  ctx.fillStyle = C.navy;
  ctx.font = "700 24px Arial, sans-serif";
  ctx.fillText("DEVELOPMENT AREAS", rightX + 34, boxTop + 52);
  ctx.fillStyle = C.deep;
  ctx.font = "600 26px Arial, sans-serif";
  wrapText(ctx, (analysis.developmentEn || []).join("  ·  "), rightX + 34, boxTop + 104, colW - 60, 34, 2);

  // Key Insight box
  const insY = 1490;
  ctx.fillStyle = "#F0F5F8";
  ctx.fillRect(110, insY, 1380, 180);
  ctx.fillStyle = C.gold;
  ctx.fillRect(110, insY, 10, 180);

  ctx.fillStyle = C.blue;
  ctx.font = "700 22px Arial, sans-serif";
  ctx.fillText("KEY INSIGHT", 148, insY + 48);
  ctx.fillStyle = C.navy;
  ctx.font = "400 27px Arial, sans-serif";
  wrapText(ctx, analysis.insightEn || "", 148, insY + 96, 1300, 38, 2);

  // Navy Footer Band — exact WorkWise palette navy
  const footerH = 220;
  const footerY = H - footerH;
  ctx.fillStyle = "#00183D";
  ctx.fillRect(0, footerY, W, footerH);

  // Draw exact original WorkWise logo centered & proportionally scaled
  if (logoImg) {
    const scale = 2.0; // proportional scale preserving exact aspect ratio
    const maxW = 1320;
    const maxH = 180;
    const ratio = Math.min(maxW / logoImg.naturalWidth, maxH / logoImg.naturalHeight, scale);
    const drawW = logoImg.naturalWidth * ratio;
    const drawH = logoImg.naturalHeight * ratio;
    ctx.drawImage(logoImg, (W - drawW) / 2, footerY + (footerH - drawH) / 2, drawW, drawH);
  }
}

$("startBtn").onclick = () => {
  show("quiz");
  renderQuestion();
};

$("prevBtn").onclick = () => {
  if (current > 0) {
    current -= 1;
    renderQuestion();
  }
};

$("nextBtn").onclick = () => {
  if (answers[current] === null) {
    $("quizError").textContent = "لطفاً پیش از ادامه، یک گزینه را انتخاب کنید.";
    $("quizError").classList.remove("hidden");
    return;
  }
  if (current < 17) {
    current += 1;
    renderQuestion();
  } else {
    renderReview();
    show("review");
  }
};

$("backToQuizBtn").onclick = () => {
  show("quiz");
  renderQuestion();
};

$("submitBtn").onclick = () => {
  if (answers.some((a) => a === null)) {
    const firstMissing = answers.findIndex((a) => a === null);
    current = firstMissing >= 0 ? firstMissing : 0;
    show("quiz");
    renderQuestion();
    $("quizError").textContent = "لطفاً به همه ۱۸ سؤال پاسخ دهید.";
    $("quizError").classList.remove("hidden");
    return;
  }
  submitAssessment();
};

$("retryAiBtn").onclick = () => submitAssessment();

$("downloadBtn").onclick = async () => {
  if (!resultData) return;
  await loadLogo();
  drawCard();
  const canvas = $("resultCanvas");
  canvas.toBlob((blob) => {
    if (!blob) {
      $("cardStatus").textContent = "خطا در تولید فایل PNG.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "WorkWise-Performance-Assessment.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    $("cardStatus").textContent = "فایل PNG با ابعاد ۱۶۰۰×۲۰۰۰ دانلود شد.";
  }, "image/png");
};

$("restartBtn").onclick = () => {
  answers.fill(null);
  current = 0;
  resultData = null;
  show("welcome");
};
