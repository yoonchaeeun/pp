const storageKey = "screenshot-note-builder-v2";
const legacyStorageKey = "screenshot-note-builder-v1";
const tokenPattern = /[\p{L}\p{N}][\p{L}\p{N}+.#%]{1,}/gu;
const hangulPattern = /[\u3131-\u318e\uac00-\ud7a3]/u;
const letterNumberPattern = /[\p{L}\p{N}]/u;
const captureHeaderPattern = /^\[[^\]]+\.(?:png|jpe?g|webp|gif|bmp|heic|heif)\]$/i;
const assetExtensionPattern = /^(png|jpe?g|webp|gif|bmp|heic|heif)$/i;
const stockKeywordGroups = {
  trend: ["trend", "momentum", "breakout", "breakdown", "bull", "bear", "상승", "하락", "반등", "추세", "강세", "약세", "돌파", "이탈"],
  supportResistance: ["support", "resistance", "range", "zone", "pivot", "지지", "저항", "구간", "레벨", "밴드", "가격대"],
  risk: ["risk", "volatility", "drawdown", "stop", "warning", "caution", "리스크", "변동성", "손절", "주의", "경계", "부담"],
  action: ["entry", "exit", "buy", "sell", "watch", "wait", "plan", "action", "매수", "매도", "관망", "대응", "전략", "분할"],
  lesson: ["lesson", "review", "discipline", "takeaway", "복기", "교훈", "원칙", "기록", "배운", "개선"],
};
const aiKeywordGroups = {
  mainArgument: ["argument", "thesis", "core", "point", "claim", "핵심", "주장", "요지", "관점", "메시지"],
  technologyTrend: ["model", "agent", "automation", "platform", "tool", "workflow", "trend", "기술", "모델", "에이전트", "자동화", "트렌드"],
  productivityInsight: ["productivity", "team", "iteration", "execution", "process", "work", "생산성", "업무", "실행", "효율", "반복", "프로세스"],
  personalTakeaway: ["takeaway", "memo", "note", "practice", "apply", "next", "인사이트", "메모", "적용", "실천", "다음", "개인"],
};
const summaryStopWords = new Set([
  "about",
  "after",
  "again",
  "also",
  "and",
  "been",
  "between",
  "but",
  "column",
  "could",
  "from",
  "have",
  "into",
  "note",
  "summary",
  "that",
  "their",
  "them",
  "there",
  "these",
  "this",
  "those",
  "through",
  "using",
  "with",
  "would",
  "stock",
  "market",
  "ai",
  "the",
  "for",
  "your",
  "you",
  "있는",
  "하는",
  "해야",
  "에서",
  "으로",
  "그리고",
  "대한",
  "관련",
  "정리",
  "요약",
  "메모",
  "노트",
  "이다",
  "있다",
]);

const USE_MOCK = true;

const state = {
  category: "stock",
  captures: [],
  ocrRunning: false,
  loading: false,
  summary: null,
  nextAssetSequence: 1,
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

const els = {
  categoryButtons: $$(".category-button"),
  imageInput: $("#imageInput"),
  pickImages: $("#pickImagesButton"),
  dropZone: $("#dropZone"),
  runOcr: $("#runOcrButton"),
  removeImages: $("#removeImagesButton"),
  progressBar: $("#progressBar"),
  status: $("#statusText"),
  captureList: $("#captureList"),
  ocrText: $("#ocrText"),
  userMemo: $("#userMemo"),
  cleanText: $("#cleanTextButton"),
  generateSummary: $("#generateSummaryButton"),
  clearText: $("#clearTextButton"),
  clearAll: $("#clearAllButton"),
  copyResult: $("#copyResultButton"),
  oneLineSummary: $("#oneLineSummary"),
  keyPoints: $("#keyPoints"),
  lessons: $("#lessons"),
};

renderCaptures();

els.categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.category = button.dataset.category;


    els.categoryButtons.forEach((item) => {
      item.classList.toggle("active", item === button);
    });


  });
});

els.pickImages.addEventListener("click", () => els.imageInput.click());

els.imageInput.addEventListener("change", (event) => {
  addFiles([...event.target.files]);
  event.target.value = "";
});

els.dropZone.addEventListener("dragover", (event) => {
  event.preventDefault();
  els.dropZone.classList.add("dragging");
});

els.dropZone.addEventListener("dragleave", () => {
  els.dropZone.classList.remove("dragging");
});

els.dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  els.dropZone.classList.remove("dragging");
  addFiles([...event.dataTransfer.files]);
});

document.addEventListener("paste", (event) => {
  const items = [...event.clipboardData.items];
  const imageItems = items.filter((item) => item.type.startsWith("image/"));

  if (imageItems.length > 0) {
    event.preventDefault();


    const files = imageItems
      .map((item, index) => {
        const blob = item.getAsFile();
        if (!blob) return null;

        const extension = blob.type.split("/")[1] || "png";

        return new File([blob], `clipboard-${Date.now()}-${index}.${extension}`, {
          type: blob.type,
        });
      })
      .filter(Boolean);

    addFiles(files);
    return;


  }

  const active = document.activeElement;
  const canEdit =
    active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement;

  if (!canEdit) {
    const text = event.clipboardData.getData("text/plain").trim();


    if (text) {
      event.preventDefault();
      appendOcrText(text);
      setStatus("Text added.");
    }


  }
});

els.runOcr.addEventListener("click", runOcr);
els.removeImages.addEventListener("click", clearCaptures);

if (els.cleanText) {
  els.cleanText.addEventListener("click", () => {
    els.ocrText.value = cleanOcrText(els.ocrText.value);
    setStatus("Text cleaned.");
  });
}

els.generateSummary.addEventListener("click", generateSummary);

if (els.clearText) {
  els.clearText.addEventListener("click", () => {
    els.ocrText.value = "";
    els.userMemo.value = "";
    resetSummary();
    setStatus("Text cleared.");
  });
}

els.clearAll.addEventListener("click", resetWorkspace);
els.copyResult.addEventListener("click", copyResult);

function addFiles(files) {
  const imageFiles = files.filter((file) => file.type.startsWith("image/"));

  if (imageFiles.length === 0) {
    setStatus("No image files found.");
    return;
  }

  for (const file of imageFiles) {
    state.captures.push(createCaptureRecord(file));
  }

  renderCaptures();
  setStatus(`${imageFiles.length} image(s) added.`);
}

async function runOcr() {
  if (state.ocrRunning) return;

  if (state.captures.length === 0) {
    setStatus("Add images first.");
    return;
  }

  if (!window.Tesseract) {
    setStatus("OCR library unavailable. Paste text manually.");
    return;
  }

  state.ocrRunning = true;
  els.runOcr.disabled = true;
  els.removeImages.disabled = true;
  updateProgress(0);

  const pending = state.captures.filter((capture) => capture.status !== "done");

  try {
    for (let index = 0; index < pending.length; index += 1) {
      const capture = pending[index];


      capture.status = "reading";
      renderCaptures();
      setStatus(`Running OCR: ${capture.name}`);

      const ocrSource = await preprocessImageForOcr(capture.file);

      const result = await Tesseract.recognize(ocrSource, "kor+eng", {
        logger(message) {
          if (message.status === "recognizing text") {
            capture.progress = Math.round(message.progress * 100);

            const totalProgress = ((index + message.progress) / pending.length) * 100;
            updateProgress(totalProgress);
            renderCaptures();
          }
        },
      });

      capture.text = result.data.text.trim();
      capture.status = "done";
      capture.progress = 100;

      appendOcrText(formatOcrChunk(capture.name, capture.text));
      renderCaptures();
    }

    updateProgress(100);
    setStatus("OCR complete.");


  } catch (error) {
    setStatus(`OCR error: ${error.message || "unknown error"}`);
  } finally {
    state.ocrRunning = false;
    els.runOcr.disabled = false;
    els.removeImages.disabled = false;
  }
}

function formatOcrChunk(name, text) {
  if (!text) return `\n\n[${name}]\n`;
  return `\n\n[${name}]\n${text}`;
}

function appendOcrText(text) {
  const current = els.ocrText.value.trim();
  els.ocrText.value = current ? `${current}\n\n${text.trim()}` : text.trim();
}

function createCaptureRecord(file) {
  return {
    id: makeId(),
    file,
    name: file.name,
    src: URL.createObjectURL(file),
    status: "queued",
    progress: 0,
    text: "",
    createdAt: new Date().toISOString(),
    assetName: makeAssetName(file),
  };
}

function makeAssetName(file) {
  const sequence = String(state.nextAssetSequence).padStart(3, "0");
  state.nextAssetSequence += 1;
  return `assets/${sequence}-capture.${getAssetExtension(file)}`;
}

function getAssetExtension(file) {
  const typeExtension = file.type?.split("/")[1]?.toLowerCase() || "";
  const nameExtension = file.name?.split(".").pop()?.toLowerCase() || "";
  const extension = assetExtensionPattern.test(typeExtension)
    ? typeExtension
    : assetExtensionPattern.test(nameExtension)
      ? nameExtension
      : "png";

  return extension === "jpeg" ? "jpg" : extension;
}

function clearCaptures() {
  for (const capture of state.captures) {
    URL.revokeObjectURL(capture.src);
  }

  state.captures = [];
  updateProgress(0);
  renderCaptures();
  setStatus("Images cleared.");
}

async function generateSummary() {
  const ocrText = cleanOcrText(els.ocrText.value);
  const userMemo = els.userMemo.value.trim();

  if (!state.category) {
    setStatus("주식 또는 AI 칼럼을 선택해주세요.");
    return;
  }

  if (!ocrText && !userMemo) {
    setStatus("OCR 텍스트 또는 사용자 메모를 입력해주세요.");
    return;
  }

  setLoading(true);

  try {
    const response = await summarizeNote(buildSummaryPayload(ocrText, userMemo));


    if (!response.success) {
      throw new Error(response.message || "Failed to generate summary.");
    }

    state.summary = response.data;
    renderSummary(response.data);
    setStatus("Summary generated.");


  } catch (error) {
    setStatus(error.message || "요약 생성 중 오류가 발생했습니다.");
  } finally {
    setLoading(false);
  }
}

function buildSummaryPayload(ocrText, userMemo) {
  return {
    category: state.category,
    ocrText,
    userMemo,
    images: state.captures.map(({ id, name, assetName, createdAt }) => ({
      id,
      name,
      assetName,
      createdAt,
    })),
  };
}

async function summarizeNote(payload) {
  if (USE_MOCK) {
    await delay(600);
    return mockSummary(payload);
  }

  const response = await fetch("/api/summarize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error("서버에 연결할 수 없습니다.");
  }

  return await response.json();
}

function mockSummary(payload) {
  const context = buildSummaryContext(payload);
  const summaryData =
    payload.category === "stock"
      ? buildStockSummaryData(context)
      : buildAiColumnSummaryData(context);

  return {
    success: true,
    data: summaryData,
  };
}

function buildSummaryContext(payload) {
  const sourceText = [payload.ocrText, payload.userMemo].filter(Boolean).join("\n");
  return {
    category: payload.category,
    sourceText,
    lines: getSummaryLines(sourceText),
    memoLines: getSummaryLines(payload.userMemo || ""),
    memoText: tidySentence(payload.userMemo || ""),
    topics: extractTopicTokens(sourceText),
    priceLevels: extractPriceLevels(payload.ocrText),
    images: payload.images || [],
  };
}

function buildStockSummaryData(context) {
  const selector = createLineSelector(context.lines, context.memoLines);
  const topicLabel = formatTopicLabel(context.topics, "the current market setup");
  const trendLine = pickAngleLine(selector, stockKeywordGroups.trend);
  const supportLine = pickAngleLine(selector, stockKeywordGroups.supportResistance);
  const riskLine = pickAngleLine(selector, stockKeywordGroups.risk);
  const actionLine = pickAngleLine(selector, stockKeywordGroups.action);
  const lessonLine = pickAngleLine(selector, stockKeywordGroups.lesson);

  const trendPoint = makeAnglePoint(
    "Trend",
    trendLine,
    `The note centers on how ${topicLabel} is changing and whether momentum is strengthening or fading.`,
  );
  const supportPoint = makeAnglePoint(
    "Support/Resistance",
    supportLine,
    buildSupportResistanceFallback(context.priceLevels),
  );
  const riskPoint = makeAnglePoint(
    "Risk",
    riskLine,
    "Define downside risk first and set the invalidation level before taking a new position.",
  );
  const actionPoint = makeAnglePoint(
    "Action Idea",
    actionLine,
    buildStockActionFallback(trendLine, context.priceLevels),
  );
  const lessonPoint = makeAnglePoint(
    "Lesson",
    lessonLine || context.memoText,
    "Turn the note into a checklist with entry, invalidation, and review points before acting.",
  );

  return {
    oneLineSummary: makeOneLine(
      `This stock note focuses on ${toSentenceFragment(trendPoint).toLowerCase()} and keeps attention on ${toSentenceFragment(riskPoint).toLowerCase()}.`,
    ),
    keyPoints: [trendPoint, supportPoint, riskPoint, actionPoint],
    lessons: [lessonPoint],
  };
}

function buildAiColumnSummaryData(context) {
  const selector = createLineSelector(context.lines, context.memoLines);
  const topicLabel = formatTopicLabel(context.topics, "the current AI workflow shift");
  const mainArgumentLine = pickAngleLine(selector, aiKeywordGroups.mainArgument);
  const technologyTrendLine = pickAngleLine(selector, aiKeywordGroups.technologyTrend);
  const productivityLine = pickAngleLine(selector, aiKeywordGroups.productivityInsight);
  const takeawayLine = pickAngleLine(selector, aiKeywordGroups.personalTakeaway);

  const mainArgumentPoint = makeAnglePoint(
    "Main Argument",
    mainArgumentLine,
    `The column argues that ${topicLabel} matters because it changes how people make decisions and structure work.`,
  );
  const technologyTrendPoint = makeAnglePoint(
    "Technology Trend",
    technologyTrendLine,
    buildAiTrendFallback(context.topics, context.images.length),
  );
  const productivityPoint = makeAnglePoint(
    "Productivity Insight",
    productivityLine,
    buildProductivityFallback(context.memoText, context.topics),
  );
  const takeawayPoint = makeAnglePoint(
    "Personal Takeaway",
    takeawayLine || context.memoText,
    "Pick one concrete workflow improvement from the note and apply it to the next real task.",
  );

  return {
    oneLineSummary: makeOneLine(
      `This AI column frames ${toSentenceFragment(mainArgumentPoint).toLowerCase()} and connects it to ${toSentenceFragment(productivityPoint).toLowerCase()}.`,
    ),
    keyPoints: [mainArgumentPoint, technologyTrendPoint, productivityPoint],
    lessons: [takeawayPoint],
  };
}

function createLineSelector(...groups) {
  const pool = dedupe(groups.flat().map(tidySentence).filter(Boolean));
  const usedIndexes = new Set();

  return {
    pick(keywords) {
      let bestIndex = -1;
      let bestScore = 0;

      for (let index = 0; index < pool.length; index += 1) {
        if (usedIndexes.has(index)) continue;

        const score = scoreLineForKeywords(pool[index], keywords);
        if (score > bestScore) {
          bestScore = score;
          bestIndex = index;
        }
      }

      if (bestIndex === -1 || bestScore === 0) return "";

      usedIndexes.add(bestIndex);
      return pool[bestIndex];
    },
    next() {
      for (let index = 0; index < pool.length; index += 1) {
        if (usedIndexes.has(index)) continue;
        usedIndexes.add(index);
        return pool[index];
      }

      return "";
    },
  };
}

function pickAngleLine(selector, keywords) {
  return selector.pick(keywords) || selector.next();
}

function scoreLineForKeywords(line, keywords) {
  const lowerLine = line.toLowerCase();

  return keywords.reduce((score, keyword) => {
    return lowerLine.includes(keyword.toLowerCase()) ? score + 1 : score;
  }, 0);
}

function makeAnglePoint(label, line, fallback) {
  const content = makeOneLine(line || fallback) || fallback;
  return `${label}: ${content}`;
}

function formatTopicLabel(topics, fallback) {
  if (topics.length === 0) return fallback;
  if (topics.length === 1) return topics[0];
  return `${topics[0]} and ${topics[1]}`;
}

function buildSupportResistanceFallback(priceLevels) {
  if (priceLevels.length >= 2) {
    return `Use ${priceLevels[0]} and ${priceLevels[1]} as the main support or resistance levels that need confirmation.`;
  }

  if (priceLevels.length === 1) {
    return `Use ${priceLevels[0]} as the first level to confirm whether support or resistance is holding.`;
  }

  return "Mark the clearest recent low and high as the working support and resistance zone before acting.";
}

function buildStockActionFallback(trendLine, priceLevels) {
  const lowerTrend = trendLine.toLowerCase();
  const referenceLevel = priceLevels[0] || "the key level";

  if (
    lowerTrend.includes("상승") ||
    lowerTrend.includes("강세") ||
    lowerTrend.includes("breakout") ||
    lowerTrend.includes("bull")
  ) {
    return `Consider a staged entry only if price holds above ${referenceLevel} and momentum confirms the move.`;
  }

  if (
    lowerTrend.includes("하락") ||
    lowerTrend.includes("약세") ||
    lowerTrend.includes("breakdown") ||
    lowerTrend.includes("bear")
  ) {
    return `Stay defensive and wait for stabilization near ${referenceLevel} before adding new risk.`;
  }

  return `Wait for confirmation around ${referenceLevel} before making the next trading decision.`;
}

function buildAiTrendFallback(topics, imageCount) {
  const topicLabel = formatTopicLabel(topics, "AI tooling");

  if (imageCount > 1) {
    return `The note suggests ${topicLabel} is becoming more integrated across multiple workflow steps instead of staying in a single tool.`;
  }

  return `The note suggests ${topicLabel} is moving from experimentation into a repeatable workflow pattern.`;
}

function buildProductivityFallback(memoText, topics) {
  if (memoText) {
    return `Translate the memo into a repeatable workflow so the idea becomes easier to reuse in daily work: ${memoText}`;
  }

  const topicLabel = formatTopicLabel(topics, "the idea in the note");
  return `Use ${topicLabel} to reduce repetitive work and shorten the feedback loop between thinking and execution.`;
}

function extractTopicTokens(text, limit = 4) {
  const counts = new Map();

  for (const token of text.match(tokenPattern) || []) {
    const normalized = token.toLowerCase();

    if (normalized.length < 2) continue;
    if (summaryStopWords.has(normalized)) continue;
    if (/^\d[\d,.%]*$/.test(normalized)) continue;

    counts.set(normalized, (counts.get(normalized) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .slice(0, limit)
    .map(([token]) => token);
}

function extractPriceLevels(text) {
  const matches = text.match(/\b\d[\d,.]{1,}\b/g) || [];
  return dedupe(matches).slice(0, 4);
}

function renderSummary(summary) {
  els.oneLineSummary.textContent = summary.oneLineSummary || "No summary generated yet.";

  renderList(els.keyPoints, summary.keyPoints);
  renderList(els.lessons, summary.lessons);
}

function renderList(element, items) {
  if (!items || items.length === 0) {
    element.innerHTML = "<li>No data</li>";
    return;
  }

  element.innerHTML = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
}

function resetSummary() {
  state.summary = null;
  els.oneLineSummary.textContent = "No summary generated yet.";
  els.keyPoints.innerHTML = "<li>No data</li>";
  els.lessons.innerHTML = "<li>No data</li>";
}

async function copyResult() {
  if (!state.summary) {
    setStatus("No summary to copy.");
    return;
  }

  const text = formatSummaryText(state.summary);

  try {
    await navigator.clipboard.writeText(text);
    setStatus("Summary copied.");
  } catch {
    setStatus("Copy failed.");
  }
}

function formatSummaryText(summary) {
  return [
    "One-line Summary",
    summary.oneLineSummary || "",
    "",
    "Key Points",
    ...(summary.keyPoints || []).map((item) => `- ${item}`),
    "",
    "Lessons Learned",
    ...(summary.lessons || []).map((item) => `- ${item}`),
  ].join("\n");
}

function resetWorkspace() {
  els.ocrText.value = "";
  els.userMemo.value = "";
  clearCaptures();
  resetSummary();
  setStatus("New note ready.");
}

async function preprocessImageForOcr(file) {
  try {
    const bitmap = await loadBitmap(file);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });


    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    ctx.drawImage(bitmap, 0, 0);

    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const mask = buildDarkTileMask(image.data, canvas.width, canvas.height);
    const expandedMask = expandTileMask(mask);

    applyOcrMask(image.data, canvas.width, expandedMask);

    ctx.putImageData(image, 0, 0);
    return await canvasToBlob(canvas);


  } catch {
    return file;
  }
}

async function loadBitmap(file) {
  if ("createImageBitmap" in window) {
    return await createImageBitmap(file);
  }

  return await new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);


    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Image load failed"));
    };

    img.src = url;


  });
}

function buildDarkTileMask(data, width, height) {
  const tileSize = 28;
  const cols = Math.ceil(width / tileSize);
  const rows = Math.ceil(height / tileSize);

  const tiles = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => false),
  );

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const stats = getTileStats(data, width, height, col, row, tileSize);
      const darkTile = stats.darkRatio > 0.48 && stats.average < 176;
      const coloredDarkTile = stats.darkRatio > 0.35 && stats.colorSpread > 26;


      tiles[row][col] = darkTile || coloredDarkTile;
    }


  }

  return {
    tiles,
    tileSize,
    cols,
    rows,
  };
}

function getTileStats(data, width, height, col, row, tileSize) {
  const startX = col * tileSize;
  const startY = row * tileSize;
  const endX = Math.min(width, startX + tileSize);
  const endY = Math.min(height, startY + tileSize);

  let count = 0;
  let dark = 0;
  let total = 0;
  let spread = 0;

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const index = (y * width + x) * 4;
      const r = data[index];
      const g = data[index + 1];
      const b = data[index + 2];
      const lum = getLuminance(r, g, b);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);


      count += 1;
      total += lum;
      spread += max - min;

      if (lum < 145) dark += 1;
    }


  }

  return {
    average: total / count,
    colorSpread: spread / count,
    darkRatio: dark / count,
  };
}

function expandTileMask(mask) {
  const expanded = Array.from({ length: mask.rows }, () =>
    Array.from({ length: mask.cols }, () => false),
  );

  for (let row = 0; row < mask.rows; row += 1) {
    for (let col = 0; col < mask.cols; col += 1) {
      if (!mask.tiles[row][col]) continue;


      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nextRow = row + dy;
          const nextCol = col + dx;

          if (
            nextRow >= 0 &&
            nextRow < mask.rows &&
            nextCol >= 0 &&
            nextCol < mask.cols
          ) {
            expanded[nextRow][nextCol] = true;
          }
        }
      }
    }


  }

  return {
    ...mask,
    tiles: expanded,
  };
}

function applyOcrMask(data, width, mask) {
  for (let index = 0; index < data.length; index += 4) {
    const pixel = index / 4;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const col = Math.floor(x / mask.tileSize);
    const row = Math.floor(y / mask.tileSize);


    if (mask.tiles[row][col]) {
      data[index] = 255;
      data[index + 1] = 255;
      data[index + 2] = 255;
      data[index + 3] = 255;
      continue;
    }

    const lum = getLuminance(data[index], data[index + 1], data[index + 2]);
    const value = lum < 178 ? 0 : 255;

    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;


  }
}

function getLuminance(r, g, b) {
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Canvas export failed"));
      }
    }, "image/png");
  });
}

function cleanOcrText(text) {
  const lines = getFilteredOcrLines(text);

  const blocks = [];
  let buffer = "";

  for (const line of lines) {
    if (!line) {
      if (buffer) {
        blocks.push(buffer);
        buffer = "";
      }


      continue;
    }

    if (isSectionLine(line) || !buffer) {
      if (buffer) blocks.push(buffer);
      buffer = line;
      continue;
    }

    if (shouldJoin(buffer, line)) {
      buffer = `${buffer} ${line}`;
    } else {
      blocks.push(buffer);
      buffer = line;
    }


  }

  if (buffer) blocks.push(buffer);

  return blocks.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function getSummaryLines(text) {
  return dedupe(getFilteredOcrLines(text).filter((line) => line.length >= 6));
}

function getFilteredOcrLines(text) {
  return normalizeOcrText(text)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !shouldDropSummaryLine(line));
}

function normalizeOcrText(text) {
  return text
    .replace(/\r/g, "")
    .replace(/[\u200b-\u200f\uFEFF]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function shouldDropSummaryLine(line) {
  if (!line) return false;
  if (captureHeaderPattern.test(line)) return true;
  return shouldDropNoiseLine(line);
}

function shouldDropNoiseLine(line) {
  const trimmed = line.trim();

  if (!trimmed) return false;

  const compact = trimmed.replace(/\s/g, "");
  const chars = [...compact];
  const hasHangul = hangulPattern.test(trimmed);
  const words = trimmed.match(tokenPattern) || [];
  const meaningful = chars.filter((char) => letterNumberPattern.test(char)).length;
  const symbolRatio = chars.length ? 1 - meaningful / chars.length : 0;
  const symbolOnlyPattern = /^[|=\-_\[\]{}()\/.\\:;,'"`~]+$/;

  if (chars.length <= 2 && !hasHangul) return true;
  if (!hasHangul && trimmed.length <= 4 && words.length <= 1) return true;
  if (symbolOnlyPattern.test(compact)) return true;
  if (symbolRatio > 0.55 && meaningful < 8) return true;
  if (!hasHangul && words.length <= 2 && trimmed.length < 40 && symbolRatio > 0.2) {
    return true;
  }
  if (!hasHangul && words.length <= 3 && symbolRatio > 0.35) return true;

  return false;
}

function shouldJoin(previous, next) {
  if (/^[-*\d]+[.)]\s/.test(next)) return false;
  if (/[.!?:;]$/.test(previous)) return false;
  if (previous.length < 36) return false;
  if (next.length < 8) return false;

  return true;
}

function isSectionLine(line) {
  return /^\[[^\]]+\]$/.test(line) || /^#{1,4}\s/.test(line);
}

function getCandidateLines(text) {
  const lines = text
    .split(/\n+/)
    .map((line) => line.replace(/^\[[^\]]+\]\s*/, "").trim())
    .filter((line) => line.length >= 16);

  const sentenceChunks = text
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 24 && line.length <= 220);

  return dedupe([...sentenceChunks, ...lines]).slice(0, 80);
}

function pickKeyPoints(lines, limit) {
  if (lines.length === 0) {
    return ["No key points found."];
  }

  return lines.slice(0, limit).map(tidySentence);
}

function makeOneLine(text) {
  const clean = tidySentence(text).replace(/^[-*]\s*/, "");

  if (!clean) return "";

  return clean.length > 150 ? `${clean.slice(0, 147)}...` : clean;
}

function tidySentence(value) {
  return value.replace(/\s+/g, " ").replace(/^[-*]\s*/, "").trim();
}

function toSentenceFragment(value) {
  return tidySentence(value).replace(/^[A-Za-z/ ]+:\s*/, "").replace(/[.!?]+$/, "");
}

function dedupe(items) {
  const seen = new Set();
  const result = [];

  for (const item of items) {
    const key = item.toLowerCase().replace(/\s+/g, " ").slice(0, 130);


    if (seen.has(key)) continue;

    seen.add(key);
    result.push(item);


  }

  return result;
}

function renderCaptures() {
  if (state.captures.length === 0) {
    els.captureList.innerHTML = `<div class="empty-state">No images</div>`;
    return;
  }

  els.captureList.innerHTML = state.captures
    .map(
      (capture) => `<article class="capture-item">         <img class="capture-thumb" src="${capture.src}" alt="" />         <div class="capture-meta">           <strong title="${escapeHtml(capture.name)}">${escapeHtml(capture.name)}</strong>           <span>${capture.status} | ${capture.progress}%</span>         </div>       </article>`,
    )
    .join("");
}

function setLoading(value) {
  state.loading = value;
  els.generateSummary.disabled = value;
  els.generateSummary.textContent = value ? "Generating..." : "Generate Summary";

  if (value) {
    setStatus("요약 생성 중...");
  }
}

function updateProgress(value) {
  els.progressBar.style.width = `${Math.max(0, Math.min(100, Math.round(value)))}%`;
}

function setStatus(message) {
  els.status.textContent = message;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random()}`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
