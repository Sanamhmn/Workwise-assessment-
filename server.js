const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const PORT = Number(process.env.PORT || 3000);
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const rateBuckets = new Map();

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const DIMENSIONS = [
  { key: "goalSetting", fa: "هدف‌گذاری", en: "Goal Setting", q: [1, 2, 3] },
  { key: "communication", fa: "ارتباطات", en: "Communication", q: [4, 5, 6] },
  { key: "feedback", fa: "بازخورد", en: "Feedback", q: [7, 8, 9] },
  { key: "coaching", fa: "مربی‌گری", en: "Coaching", q: [10, 11, 12] },
  { key: "performanceConsequences", fa: "پیامدهای عملکرد", en: "Performance Consequences", q: [13, 14, 15] },
  { key: "expectationsMonitoring", fa: "انتظارات و پایش", en: "Expectations & Monitoring", q: [16, 17, 18] }
];

const DISCLAIMER_FA =
  "این یک خودارزیابی آموزشی بر اساس پاسخ‌های شخصی شماست و آزمون استاندارد یا ارزیابی قطعی صلاحیت مدیریتی نیست.";

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
}

function send(res, status, body, type = "application/json; charset=utf-8") {
  setSecurityHeaders(res);
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" });
  res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64_000) {
        reject(new Error("درخواست ارسالی بیش از حد بزرگ است."));
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        reject(new Error("فرمت داده ارسالی معتبر نیست."));
      }
    });
    req.on("error", () => reject(new Error("خطا در دریافت داده.")));
  });
}

function calculateScores(answers) {
  if (!Array.isArray(answers) || answers.length !== 18) {
    throw new Error("برای دریافت نتیجه باید به هر ۱۸ سؤال پاسخ داده شود.");
  }
  for (let i = 0; i < answers.length; i += 1) {
    const v = answers[i];
    if (!Number.isInteger(v) || v < 1 || v > 5) {
      throw new Error(`پاسخ سؤال ${i + 1} معتبر نیست. مقدار باید عددی صحیح بین ۱ تا ۵ باشد.`);
    }
  }
  return DIMENSIONS.map((d) => {
    const avg = d.q.reduce((sum, n) => sum + answers[n - 1], 0) / 3;
    const score = Math.round(((avg - 1) / 4) * 100);
    return {
      key: d.key,
      label: d.fa,
      en: d.en,
      average: Number(avg.toFixed(2)),
      score
    };
  });
}

function buildFallbackAnalysis(scores) {
  const sortedDesc = [...scores].sort((a, b) => b.score - a.score);
  const sortedAsc = [...scores].sort((a, b) => a.score - b.score);
  const avgAll = Math.round(scores.reduce((s, d) => s + d.score, 0) / scores.length);
  const spread = sortedDesc[0].score - sortedAsc[0].score;

  // Keep strengths and development areas mutually exclusive.
  // A perfectly flat profile has no defensible low-scoring development area.
  const strengths = sortedDesc.slice(0, 2);
  const strengthKeys = new Set(strengths.map((item) => item.key));
  const dev = spread === 0
    ? []
    : sortedAsc.filter((item) => !strengthKeys.has(item.key)).slice(0, 2);

  let titleFa = "مدیریت عملکرد متوازن";
  let titleEn = "Balanced Performance Manager";
  if (avgAll >= 80 && spread <= 15) {
    titleFa = "پروفایل مدیریتی منسجم و پایدار";
    titleEn = "Consistent Performance Leader";
  } else if (avgAll <= 25 && spread <= 15) {
    titleFa = "نقطه شروع ساختارمند در مدیریت عملکرد";
    titleEn = "Emerging Performance Builder";
  } else if (spread > 20) {
    titleFa = `تمرکز برجسته بر ${strengths[0].label}`;
    titleEn = `${strengths[0].en}-Focused Manager`;
  }

  const insightFa =
    spread <= 10
      ? `امتیازهای شما در شش بُعد بسیار به هم نزدیک است (میانگین ${avgAll} از ۱۰۰)؛ این نشان‌دهنده الگوی نسبتاً یکدستی در رفتارهای گزارش‌شده شماست.`
      : `بالاترین امتیاز شما در «${strengths[0].label}» (${strengths[0].score}) و پایین‌ترین امتیاز در «${dev[0].label}» (${dev[0].score}) ثبت شده است که اختلافی برابر با ${spread} امتیاز را نشان می‌دهد.`;

  const insightEn =
    spread <= 10
      ? `Scores across all six dimensions are closely aligned (avg ${avgAll}/100), reflecting a consistent self-reported pattern.`
      : `Highest score in ${strengths[0].en} (${strengths[0].score}) vs. ${dev[0].en} (${dev[0].score}) shows a ${spread}-point gap.`;

  const reportFa =
    `بر اساس پاسخ‌های ثبت‌شده شما به ۱۸ سؤال ارزیابی، میانگین امتیاز در شش بُعد مدیریت عملکرد برابر با ${avgAll} از ۱۰۰ است. ` +
    `دو بُعدی که بالاترین امتیاز را به خود اختصاص داده‌اند «${strengths[0].label}» (${strengths[0].score}) و «${strengths[1].label}» (${strengths[1].score}) هستند. ` +
    (dev.length
      ? `در مقابل، «${dev[0].label}» (${dev[0].score})` +
        (dev[1] ? ` و «${dev[1].label}» (${dev[1].score})` : "") +
        ` نسبت به سایر ابعاد فضای بیشتری برای توجه و توسعه نشان می‌دهند.`
      : "در این پروفایل، به دلیل نزدیکی یا برابری امتیازها، بُعد ضعیف‌تری برای معرفی به‌عنوان حوزه توسعه از سایر ابعاد متمایز نیست.");

  return {
    aiConfigured: Boolean(process.env.OPENAI_API_KEY),
    aiUsed: false,
    title: titleFa,
    titleEn,
    strengths: strengths.map((x) => x.label),
    strengthsEn: strengths.map((x) => x.en),
    development: dev.map((x) => x.label),
    developmentEn: dev.map((x) => x.en),
    insight: insightFa,
    insightEn,
    report: reportFa
  };
}

async function analyzeWithOpenAI(answers, scores) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return buildFallbackAnalysis(scores);
  }

  const compact = scores.map((s) => `${s.label} (${s.en}): ${s.score}/100`).join("\n");
  const prompt = `نقش تو تحلیل‌گر ارزیابی آموزشی WorkWise در حوزه مدیریت عملکرد است.
پاسخ‌های عددی شرکت‌کننده (۱ تا ۱۸): ${answers.join(", ")}
امتیازهای قطعی شش بُعد (هرگز تغییر نده):
${compact}

فقط بر اساس همین پاسخ‌ها یک تحلیل کوتاه، دقیق و اختصاصی تولید کن. خروجی فقط JSON معتبر با این کلیدها باشد:
{
  "title": "عنوان توصیفی و خلاقانه فارسی",
  "titleEn": "Short 2-5 word descriptive English profile title for the results card",
  "strengths": ["نام فارسی دقیق دو بُعد با بالاترین امتیاز"],
  "strengthsEn": ["Exact English names of the same 2 strongest dimensions"],
  "development": ["نام فارسی دقیق ۱ یا ۲ بُعد با پایین‌ترین امتیاز"],
  "developmentEn": ["Exact English names of the same 1 or 2 development dimensions"],
  "insight": "یک بینش کلیدی فارسی بدون توصیه یا راهکار",
  "insightEn": "One concise English key insight sentence (max 140 chars), no advice",
  "report": "یک پاراگراف تحلیلی فارسی درباره الگوی امتیازها"
}

قواعد:
- بدون توصیه، بدون برنامه اقدام، بدون تشخیص روان‌شناختی، بدون اغراق.
- فقط از نام دقیق شش بُعد استفاده کن:
  Goal Setting / هدف‌گذاری
  Communication / ارتباطات
  Feedback / بازخورد
  Coaching / مربی‌گری
  Performance Consequences / پیامدهای عملکرد
  Expectations & Monitoring / انتظارات و پایش`;

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      input: [
        { role: "system", content: [{ type: "input_text", text: "Return ONLY valid JSON matching the requested schema. Do not modify calculated scores." }] },
        { role: "user", content: [{ type: "input_text", text: prompt }] }
      ],
      text: { format: { type: "json_object" } }
    })
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error("OpenAI API error:", response.status, detail.slice(0, 500));
    throw new Error("سرویس تحلیل هوشمند موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید.");
  }

  const data = await response.json();
  const outputText = (data.output || [])
    .flatMap((item) => item.content || [])
    .find((c) => c.type === "output_text")?.text;

  if (!outputText) {
    throw new Error("پاسخ تحلیلی قابل خواندن دریافت نشد.");
  }

  const parsed = JSON.parse(outputText);
  const fallback = buildFallbackAnalysis(scores);

  return {
    aiConfigured: true,
    aiUsed: true,
    title: String(parsed.title || fallback.title),
    titleEn: String(parsed.titleEn || fallback.titleEn),
    // These fields are always derived from calculated scores, never trusted from the model.
    strengths: fallback.strengths,
    strengthsEn: fallback.strengthsEn,
    development: fallback.development,
    developmentEn: fallback.developmentEn,
    insight: String(parsed.insight || fallback.insight),
    insightEn: String(parsed.insightEn || fallback.insightEn),
    report: String(parsed.report || fallback.report)
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    return send(res, 200, { ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY) });
  }

  if (req.method === "POST" && url.pathname === "/api/analyze") {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      return send(res, 429, { error: "تعداد درخواست‌ها زیاد است. لطفاً یک دقیقه صبر کنید و دوباره تلاش کنید." });
    }
    try {
      const body = await readBody(req);
      const scores = calculateScores(body.answers);
      let analysis;
      let warning = null;
      try {
        analysis = await analyzeWithOpenAI(body.answers, scores);
      } catch (aiErr) {
        analysis = buildFallbackAnalysis(scores);
        warning = aiErr.message || "تحلیل هوشمند موقتاً در دسترس نبود و گزارش آماری جایگزین نمایش داده شد.";
      }
      return send(res, 200, {
        scores,
        analysis,
        warning,
        disclaimer: DISCLAIMER_FA
      });
    } catch (err) {
      return send(res, 400, { error: err.message || "درخواست نامعتبر است." });
    }
  }

  if (req.method === "GET") {
    const rawPath = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
    const filePath = path.resolve(PUBLIC, rawPath);
    if (!filePath.startsWith(PUBLIC + path.sep) && filePath !== path.join(PUBLIC, "index.html")) {
      return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
    }
    fs.readFile(filePath, (err, content) => {
      if (err) {
        return send(res, 404, "Not found", "text/plain; charset=utf-8");
      }
      const ext = path.extname(filePath).toLowerCase();
      send(res, 200, content, MIME[ext] || "application/octet-stream");
    });
    return;
  }

  send(res, 404, { error: "مسیر یافت نشد." });
});

server.listen(PORT, () => {
  console.log(`WorkWise Performance Management Assessment running on port ${PORT}`);
});
