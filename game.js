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
  savedReports: [],
  savedReportFilters: {
    query: "",
    status: "all",
    sort: "latest",
    favoriteOnly: false,
  },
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
  symbolInput: $("#symbolInput"),
  tagsInput: $("#tagsInput"),
  importanceInput: $("#importanceInput"),
  importanceValue: $("#importanceValue"),
  statusInput: $("#statusInput"),
  favoriteInput: $("#favoriteInput"),
  outcomeInput: $("#outcomeInput"),
  cleanText: $("#cleanTextButton"),
  generateSummary: $("#generateSummaryButton"),
  clearText: $("#clearTextButton"),
  clearAll: $("#clearAllButton"),
  copyResult: $("#copyResultButton"),
  saveReport: $("#saveReportButton"),
  exportAllJson: $("#exportAllJsonButton"),
  exportAllCsv: $("#exportAllCsvButton"),
  oneLineSummary: $("#oneLineSummary"),
  keyPoints: $("#keyPoints"),
  lessons: $("#lessons"),
  savedReportsCount: $("#savedReportsCount"),
  savedReportsList: $("#savedReportsList"),
  savedSearchInput: $("#savedSearchInput"),
  savedStatusFilter: $("#savedStatusFilter"),
  savedSortSelect: $("#savedSortSelect"),
  savedFavoriteFilter: $("#savedFavoriteFilter"),
};

hydrateSavedReports();
renderCaptures();
renderSavedReports();
syncImportanceValue();

els.categoryButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.category = button.dataset.category;
    syncCategoryButtons();
  });
});

els.pickImages.addEventListener("click", () => els.imageInput.click());
els.importanceInput?.addEventListener("input", syncImportanceValue);
els.savedSearchInput?.addEventListener("input", handleSavedReportFilterChange);
els.savedStatusFilter?.addEventListener("change", handleSavedReportFilterChange);
els.savedSortSelect?.addEventListener("change", handleSavedReportFilterChange);
els.savedFavoriteFilter?.addEventListener("change", handleSavedReportFilterChange);
els.exportAllJson?.addEventListener("click", exportAllReportsJson);
els.exportAllCsv?.addEventListener("click", exportAllReportsCsv);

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
  // TODO: Verify paste screenshot in browser.
  // TODO: Verify no console errors after image paste.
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
els.saveReport.addEventListener("click", saveReport);
els.savedReportsList.addEventListener("click", handleSavedReportClick);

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

  // TODO: Verify OCR with real Tesseract CDN.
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
  const ocrText = cleanTextForSummary(els.ocrText.value);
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
  if (hasBreakoutRetestAccumulationSetup(context)) {
    return buildStockBreakoutRetestSummaryData(context);
  }

  return {
    oneLineSummary: buildStockOneLineSummary(context),
    keyPoints: dedupe([
      buildStockFlowPoint(context),
      buildStockLevelPoint(context),
      buildStockRiskPoint(context),
      buildStockActionPoint(context),
    ]).slice(0, 4),
    lessons: dedupe([buildStockLessonPoint(context)]).slice(0, 2),
  };
}

function buildStockBreakoutRetestSummaryData(context) {
  const selector = createLineSelector(context.lines, context.memoLines);
  const breakoutLine = pickStockSourceLine(
    selector,
    ["일봉", "저항", "저항선", "저항라인", "돌파", "뚫"],
    "일봉 기준으로 보던 저항라인이 이미 돌파된 상태라는 점이 출발점이다."
  );
  const supportLine = pickStockSourceLine(
    selector,
    ["지지", "이제는 지지", "지지가 되는", "지지 지점"],
    "이전 저항 구간은 이제 지지 역할을 하는 자리로 해석하고 있다."
  );
  const retestLine = pickStockSourceLine(
    selector,
    ["내려왔", "되돌림", "눌림", "지지 지점까지"],
    "가격이 그 지지 지점까지 다시 내려온 상태로 보고 있다."
  );
  const rawAccumulationLine = pickStockSourceLine(
    selector,
    ["모아", "모아가기", "좋은 구간", "분할", "매수"],
    ""
  );
  const accumulationLine =
    isWeakAccumulationLine(rawAccumulationLine)
      ? buildStockAccumulationFallback(retestLine)
      : rawAccumulationLine;

  return {
    oneLineSummary: buildStockBreakoutRetestOneLine(breakoutLine, supportLine, accumulationLine),
    keyPoints: dedupe([
      makeOneLine(breakoutLine),
      makeOneLine(supportLine),
      makeOneLine(retestLine),
      makeOneLine(accumulationLine),
    ]).slice(0, 4),
    lessons: [
      "전문가 관점에서는 돌파 이후 첫 되돌림이 이전 저항을 지지로 전환시키는지 확인하는 과정이 중요하며, 그 지지가 유지될 때 눌림목 매집 논리가 더 선명해진다.",
    ],
  };
}

function buildAiColumnSummaryData(context) {
  return {
    oneLineSummary: buildAiOneLineSummary(context),
    keyPoints: dedupe([
      buildAiMainPoint(context),
      buildAiTrendPoint(context),
      buildAiProductivityPoint(context),
    ]).slice(0, 4),
    lessons: dedupe([buildAiTakeawayPoint(context)]).slice(0, 2),
  };
}

function buildStockOneLineSummary(context) {
  return makeOneLine(`${buildStockFlowPoint(context)} ${buildStockActionPoint(context)}`);
}

function hasBreakoutRetestAccumulationSetup(context) {
  const sourceText = context.sourceText.toLowerCase();
  return (
    hasAnyKeyword(sourceText, ["저항", "저항선", "저항라인", "돌파", "뚫"]) &&
    hasAnyKeyword(sourceText, ["지지", "지지선", "지지 지점", "지지구간"]) &&
    hasAnyKeyword(sourceText, ["내려왔", "되돌림", "눌림", "조정", "내려왔으니"]) &&
    hasAnyKeyword(sourceText, ["모아", "분할", "매수", "모아가기"])
  );
}

function buildStockBreakoutRetestOneLine(breakoutLine, supportLine, accumulationLine) {
  return makeOneLine(
    `${toSentenceFragment(breakoutLine)} ${toSentenceFragment(supportLine)} ${toSentenceFragment(accumulationLine)}.`
  );
}

function buildStockFlowPoint(context) {
  const sourceText = context.sourceText.toLowerCase();

  if (hasAnyKeyword(sourceText, ["하락", "약세", "이탈", "조정", "breakdown", "bear"])) {
    return "전반 흐름은 하락 압력을 가볍게 보기보다 추가 약세 가능성까지 열어 두고 확인하는 편이 자연스럽다.";
  }

  if (hasAnyKeyword(sourceText, ["상승", "반등", "돌파", "강세", "breakout", "bull"])) {
    return "전반 흐름은 반등이나 상승 가능성이 보이지만 추격보다 확인을 우선하는 보수적인 해석이 더 적절하다.";
  }

  return "전반 흐름은 방향을 단정하기보다 핵심 구간을 확인하면서 대응해야 한다는 쪽에 가깝다.";
}

function buildStockLevelPoint(context) {
  if (context.priceLevels.length >= 2) {
    return `${context.priceLevels[0]} 부근과 ${context.priceLevels[1]} 부근을 핵심 가격 구간으로 보고, 지지와 저항 반응을 먼저 확인하는 편이 좋다.`;
  }

  if (context.priceLevels.length === 1) {
    return `${context.priceLevels[0]} 부근이 중요한 기준선으로 보여 해당 구간의 반응을 중심으로 판단하는 편이 적절하다.`;
  }

  return "가격은 단일 방향 해석보다 지지와 저항이 겹치는 구간을 먼저 추려서 대응하는 방식이 더 안정적이다.";
}

function buildStockRiskPoint(context) {
  const sourceText = context.sourceText.toLowerCase();

  if (hasAnyKeyword(sourceText, ["변동성", "리스크", "손절", "주의", "경계", "위험"])) {
    return "리스크 관리는 변동성 확대 가능성을 전제로 두고 손절 기준과 대응 순서를 먼저 정해야 한다.";
  }

  return "리스크는 방향 판단이 늦어질 때보다 대응 기준이 없을 때 커지므로 손실 제한 조건을 먼저 세우는 편이 중요하다.";
}

function buildStockActionPoint(context) {
  if (context.memoText) {
    return describeMemoIntent(context.memoText, "stock");
  }

  if (context.priceLevels.length > 0) {
    return `${context.priceLevels[0]} 부근 반응을 확인한 뒤 작게 대응 범위를 넓혀 가는 방식이 더 안전하다.`;
  }

  return "실행은 성급한 진입보다 기준 구간 확인 이후에 분할로 대응하는 쪽이 더 무난하다.";
}

function buildStockLessonPoint(context) {
  if (context.memoText) {
    return "이번 메모의 핵심은 방향 예측보다 먼저 세운 기준이 실제 대응의 질을 좌우한다는 점이다.";
  }

  return "이번 노트의 교훈은 추세 해석보다 먼저 대응 기준과 복기 포인트를 정리해 두는 습관이 중요하다는 점이다.";
}

function buildAiOneLineSummary(context) {
  return makeOneLine(`${buildAiMainPoint(context)} ${buildAiTakeawayPoint(context)}`);
}

function buildAiMainPoint(context) {
  const sourceText = context.sourceText.toLowerCase();

  if (hasAnyKeyword(sourceText, ["에이전트", "agent", "자동화", "workflow", "워크플로"])) {
    return "핵심 메시지는 AI를 단일 기능이 아니라 여러 단계를 이어 주는 작업 흐름으로 이해해야 한다는 점이다.";
  }

  if (hasAnyKeyword(sourceText, ["생산성", "효율", "업무", "process", "work"])) {
    return "핵심 메시지는 AI의 가치를 기술 이름보다 실제 업무 방식과 생산성 변화에서 읽어야 한다는 점이다.";
  }

  return "핵심 메시지는 AI 활용을 아이디어 수준이 아니라 실제 실행 방식의 변화로 연결해야 한다는 점이다.";
}

function buildAiTrendPoint(context) {
  const sourceText = context.sourceText.toLowerCase();

  if (hasAnyKeyword(sourceText, ["에이전트", "agent", "자동화", "workflow", "워크플로"])) {
    return "기술 흐름은 한 번의 답변보다 여러 단계를 이어 주는 자동화와 워크플로 중심으로 이동하고 있다.";
  }

  if (hasAnyKeyword(sourceText, ["모델", "tool", "platform", "도구"])) {
    return "기술 흐름은 개별 도구 비교보다 실제 작업에 자연스럽게 붙는 사용 방식 쪽으로 무게가 옮겨가고 있다.";
  }

  return "기술 흐름은 실험적인 사용을 넘어 반복 가능한 작업 루틴으로 정착되는 방향에 가깝다.";
}

function buildAiProductivityPoint(context) {
  const sourceText = context.sourceText.toLowerCase();
  const memoText = context.memoText.toLowerCase();

  if (hasAnyKeyword(sourceText, ["반복", "자동화", "생산성", "정리"])) {
    return "생산성 측면에서는 반복 작업을 줄이고 정리 속도를 높이는 방식으로 효과를 확인하기 쉬워 보인다.";
  }

  if (hasAnyKeyword(memoText, ["문서", "작성", "정리", "자동화"])) {
    return "생산성 측면에서는 문서 작성이나 정리 같은 반복 업무부터 작게 적용할 때 체감 효과가 빠를 가능성이 크다.";
  }

  return "생산성 측면에서는 작은 업무 단위부터 적용해 반복 시간을 줄이는 방식이 가장 현실적인 접근이다.";
}

function buildAiTakeawayPoint(context) {
  if (context.memoText) {
    return describeMemoIntent(context.memoText, "ai");
  }

  return "실천 포인트는 당장 다음 작업에서 작은 자동화 실험 하나를 정해 실제 루틴에 연결해 보는 것이다.";
}

function describeMemoIntent(memoText, category) {
  const lowerMemoText = memoText.toLowerCase();

  if (category === "stock") {
    if (hasAnyKeyword(lowerMemoText, ["손절", "기준", "원칙"])) {
      return "메모를 보면 진입 자체보다 손절 기준과 대응 원칙을 먼저 정리해 두려는 의도가 분명하다.";
    }

    if (hasAnyKeyword(lowerMemoText, ["관망", "기다", "확인"])) {
      return "메모를 보면 서두르기보다 확인 구간을 충분히 본 뒤 대응하겠다는 태도가 중심에 있다.";
    }

    if (hasAnyKeyword(lowerMemoText, ["분할", "비중", "매수", "매도"])) {
      return "메모를 보면 한 번에 결론을 내리기보다 비중을 나눠서 대응하려는 전략이 중요하게 잡혀 있다.";
    }

    return "메모를 보면 본인만의 대응 기준을 먼저 세운 뒤 움직이려는 관점이 분명하게 드러난다.";
  }

  if (hasAnyKeyword(lowerMemoText, ["자동화", "적용", "실험", "다음"])) {
    return "메모를 보면 다음 작업부터 자동화를 작게 적용해 실제 루틴으로 옮기려는 방향이 분명하다.";
  }

  if (hasAnyKeyword(lowerMemoText, ["문서", "작성", "정리", "기록"])) {
    return "메모를 보면 문서 작성과 정리 같은 반복 업무에 먼저 연결해 보려는 실천 의지가 읽힌다.";
  }

  return "메모를 보면 아이디어를 읽고 끝내지 않고 바로 실행 방식으로 옮겨 보려는 의도가 분명하다.";
}

function hasAnyKeyword(text, keywords) {
  return keywords.some((keyword) => text.includes(keyword.toLowerCase()));
}

function findSourceLine(context, keywords, fallback = "") {
  const selector = createLineSelector(context.lines, context.memoLines);
  return selector.pick(keywords) || fallback;
}

function pickStockSourceLine(selector, keywords, fallback = "") {
  return selector.pick(keywords) || fallback;
}

function isWeakAccumulationLine(line) {
  if (!line) return true;

  const lowerLine = line.toLowerCase();
  return (
    !hasAnyKeyword(lowerLine, ["모아가기", "좋은 구간", "매수", "분할"]) ||
    lowerLine === "하락에 모아가라는 말"
  );
}

function buildStockAccumulationFallback(retestLine) {
  if (hasAnyKeyword(retestLine.toLowerCase(), ["모아가기", "좋은 구간", "매수", "분할"])) {
    return retestLine;
  }

  return "지지 구간까지 내려온 만큼 현재는 모아가기 좋은 자리로 볼 수 있다.";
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

async function saveReport() {
  if (!state.summary) {
    setStatus("No summary to save.");
    return;
  }

  const report = createSavedReportRecord();
  state.savedReports = [report, ...state.savedReports].slice(0, 20);
  persistSavedReports();
  renderSavedReports();

  try {
    await exportReportArchive(report);
    setStatus("Report saved to list, text, and JSON files.");
  } catch (error) {
    if (error?.name === "AbortError") {
      setStatus("Report saved to list. File save was canceled.");
      return;
    }

    setStatus("Report saved to list, but file export failed.");
  }
}

function createSavedReportRecord() {
  return {
    id: makeId(),
    title: buildSavedReportTitle(),
    category: state.category,
    savedAt: new Date().toISOString(),
    symbol: els.symbolInput?.value.trim() || "",
    tags: parseTags(els.tagsInput?.value || ""),
    importance: clampImportance(els.importanceInput?.value || 0),
    status: normalizeTrackingStatus(els.statusInput?.value || "new"),
    favorite: Boolean(els.favoriteInput?.checked),
    outcome: els.outcomeInput?.value.trim() || "",
    ocrText: els.ocrText.value.trim(),
    userMemo: els.userMemo.value.trim(),
    images: state.captures.map(({ id, name, assetName, createdAt }) => ({
      id,
      name,
      assetName,
      createdAt,
    })),
    summary: normalizeSummaryRecord(state.summary),
  };
}

async function exportReportArchive(report) {
  const textFilename = buildReportArchiveFilename(report, "txt");
  const jsonFilename = buildReportArchiveFilename(report, "json");
  const textContent = formatReportArchiveText(report);
  const jsonContent = formatReportArchiveJson(report);

  if (canUseFilePicker()) {
    await saveFileWithPicker({
      filename: textFilename,
      mimeType: "text/plain;charset=utf-8",
      content: textContent,
      description: "Text files",
      extensions: [".txt"],
      pickerId: "report-archive-text",
    });

    await saveFileWithPicker({
      filename: jsonFilename,
      mimeType: "application/json",
      content: jsonContent,
      description: "JSON files",
      extensions: [".json"],
      pickerId: "report-archive-json",
    });

    return;
  }

  downloadFile(textFilename, textContent, "text/plain;charset=utf-8");
  downloadFile(jsonFilename, jsonContent, "application/json");
}

function canUseFilePicker() {
  return typeof window.showSaveFilePicker === "function" && window.isSecureContext;
}

async function saveFileWithPicker({ filename, mimeType, content, description, extensions, pickerId }) {
  const handle = await window.showSaveFilePicker({
    suggestedName: filename,
    id: pickerId,
    startIn: "documents",
    types: [
      {
        description,
        accept: { [mimeType.split(";")[0]]: extensions },
      },
    ],
  });

  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function formatReportArchiveText(report) {
  return [
    `REPORT ID: ${report.id}`,
    `TITLE: ${report.title}`,
    `CATEGORY: ${getCategoryLabel(report.category)}`,
    `SAVED AT: ${report.savedAt}`,
    "",
    "[OCR TEXT]",
    report.ocrText || "",
    "",
    "[USER MEMO]",
    report.userMemo || "",
    "",
    "[ONE-LINE SUMMARY]",
    report.summary.oneLineSummary || "",
    "",
    "[KEY POINTS]",
    ...(report.summary.keyPoints || []).map((item) => `- ${item}`),
    "",
    "[LESSONS LEARNED]",
    ...(report.summary.lessons || []).map((item) => `- ${item}`),
    "",
    "[IMAGES]",
    ...formatReportImageLines(report.images || []),
  ].join("\n").trim();
}

function formatReportArchiveJson(report) {
  return JSON.stringify(buildReportArchiveData(report), null, 2);
}

function buildReportArchiveData(report) {
  const images = (report.images || []).map((image) => ({
    id: image.id,
    name: image.name,
    assetName: image.assetName,
    createdAt: image.createdAt,
  }));

  return {
    schemaVersion: 1,
    reportId: report.id,
    title: report.title,
    category: report.category,
    sourceType: "screenshot_note",
    savedAt: report.savedAt,
    source: {
      symbol: report.symbol || "",
      author: "",
      channel: "",
      capturedAt: report.images?.[0]?.createdAt || report.savedAt,
      language: hasHangulPattern(report.ocrText || report.userMemo || "") ? "ko" : "en",
    },
    raw: {
      ocrText: report.ocrText || "",
      userMemo: report.userMemo || "",
      images,
    },
    analysis: {
      analysisVersion: "v1",
      oneLineSummary: report.summary.oneLineSummary || "",
      keyPoints: report.summary.keyPoints || [],
      lessonsLearned: report.summary.lessons || [],
      tags: report.tags || [],
      confidence: null,
    },
    tracking: {
      importance: clampImportance(report.importance),
      favorite: Boolean(report.favorite),
      status: normalizeTrackingStatus(report.status),
      outcome: report.outcome || "",
      reviewedAt: "",
      reviewNotes: "",
    },
    links: {
      rawTextFile: buildReportArchiveFilename(report, "txt"),
      imagesFolder: "",
    },
    exportMeta: {
      exportedAt: new Date().toISOString(),
      source: "screenshot-note-builder",
      formatVersion: 1,
    },
  };
}

function hasHangulPattern(text) {
  return hangulPattern.test(text || "");
}

function formatReportImageLines(images) {
  if (!images.length) {
    return ["- No images"];
  }

  return images.map((image, index) => {
    return `- ${index + 1}. ${image.name} | ${image.assetName} | ${image.createdAt}`;
  });
}

function buildReportArchiveFilename(report, extension) {
  const stamp = formatFileTimestamp(report.savedAt);
  const category = report.category === "ai_column" ? "ai-column" : "stock";
  const title = slugifyFilenameSegment(report.title || "report");
  return `${stamp}-${category}-${title}.${extension}`;
}

function formatFileTimestamp(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "report";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return `${year}${month}${day}-${hours}${minutes}${seconds}`;
}

function slugifyFilenameSegment(value) {
  const normalized = String(value || "")
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .toLowerCase();

  return normalized.slice(0, 48) || "report";
}

function buildSavedReportTitle() {
  const summaryTitle = tidySentence(state.summary?.oneLineSummary || "");

  if (summaryTitle) {
    return summaryTitle.length > 72 ? `${summaryTitle.slice(0, 69)}...` : summaryTitle;
  }

  return `${getCategoryLabel(state.category)} Report`;
}

function handleSavedReportClick(event) {
  const actionButton = event.target.closest("button[data-action]");
  if (!actionButton) return;

  const reportId = actionButton.dataset.reportId;
  if (!reportId) return;

  if (actionButton.dataset.action === "load") {
    loadSavedReport(reportId);
    return;
  }

  if (actionButton.dataset.action === "delete") {
    deleteSavedReport(reportId);
  }
}

function loadSavedReport(reportId) {
  const report = state.savedReports.find((item) => item.id === reportId);
  if (!report) {
    setStatus("Saved report not found.");
    return;
  }

  state.category = report.category || "stock";
  syncCategoryButtons();
  els.ocrText.value = report.ocrText || "";
  els.userMemo.value = report.userMemo || "";
  if (els.symbolInput) els.symbolInput.value = report.symbol || "";
  if (els.tagsInput) els.tagsInput.value = (report.tags || []).join(", ");
  if (els.importanceInput) els.importanceInput.value = String(clampImportance(report.importance));
  if (els.statusInput) els.statusInput.value = normalizeTrackingStatus(report.status);
  if (els.favoriteInput) els.favoriteInput.checked = Boolean(report.favorite);
  if (els.outcomeInput) els.outcomeInput.value = report.outcome || "";
  syncImportanceValue();
  state.summary = normalizeSummaryRecord(report.summary);
  renderSummary(state.summary);
  setStatus("Saved report loaded.");
}

function handleSavedReportFilterChange() {
  state.savedReportFilters.query = tidySentence(els.savedSearchInput?.value || "").toLowerCase();
  state.savedReportFilters.status = els.savedStatusFilter?.value || "all";
  state.savedReportFilters.sort = els.savedSortSelect?.value || "latest";
  state.savedReportFilters.favoriteOnly = Boolean(els.savedFavoriteFilter?.checked);
  renderSavedReports();
}

function exportAllReportsJson() {
  if (state.savedReports.length === 0) {
    setStatus("No saved reports to export.");
    return;
  }

  const payload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    count: state.savedReports.length,
    reports: state.savedReports.map((report) => buildReportArchiveData(report)),
  };

  downloadFile(
    `saved-reports-${formatFileTimestamp(new Date().toISOString())}.json`,
    JSON.stringify(payload, null, 2),
    "application/json",
  );
  setStatus("All saved reports exported as JSON.");
}

function exportAllReportsCsv() {
  if (state.savedReports.length === 0) {
    setStatus("No saved reports to export.");
    return;
  }

  const rows = [
    [
      "reportId",
      "title",
      "category",
      "savedAt",
      "symbol",
      "tags",
      "importance",
      "status",
      "favorite",
      "oneLineSummary",
      "keyPoints",
      "lessonsLearned",
      "outcome",
      "userMemo",
      "ocrText",
      "imageCount",
    ],
    ...state.savedReports.map((report) => [
      report.id,
      report.title,
      report.category,
      report.savedAt,
      report.symbol || "",
      (report.tags || []).join(", "),
      String(clampImportance(report.importance)),
      normalizeTrackingStatus(report.status),
      report.favorite ? "true" : "false",
      report.summary?.oneLineSummary || "",
      (report.summary?.keyPoints || []).join(" | "),
      (report.summary?.lessons || []).join(" | "),
      report.outcome || "",
      report.userMemo || "",
      report.ocrText || "",
      String((report.images || []).length),
    ]),
  ];

  downloadFile(
    `saved-reports-${formatFileTimestamp(new Date().toISOString())}.csv`,
    rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n"),
    "text/csv;charset=utf-8",
  );
  setStatus("All saved reports exported as CSV.");
}

function deleteSavedReport(reportId) {
  const nextReports = state.savedReports.filter((item) => item.id !== reportId);

  if (nextReports.length === state.savedReports.length) {
    setStatus("Saved report not found.");
    return;
  }

  state.savedReports = nextReports;
  persistSavedReports();
  renderSavedReports();
  setStatus("Saved report deleted.");
}

function hydrateSavedReports() {
  state.savedReports = loadSavedReports();
}

function loadSavedReports() {
  const storage = getAppStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(storageKey) || storage.getItem(legacyStorageKey);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    const reports = Array.isArray(parsed) ? parsed : parsed.savedReports;
    if (!Array.isArray(reports)) return [];

    return reports.map(normalizeSavedReportRecord).filter(Boolean);
  } catch {
    return [];
  }
}

function persistSavedReports() {
  const storage = getAppStorage();
  if (!storage) return;

  try {
    storage.setItem(
      storageKey,
      JSON.stringify({
        savedReports: state.savedReports,
      }),
    );
  } catch {
    setStatus("Report save failed.");
  }
}

function getAppStorage() {
  try {
    return globalThis.localStorage || window.localStorage || null;
  } catch {
    return null;
  }
}

function normalizeSavedReportRecord(report) {
  if (!report || typeof report !== "object") return null;

  return {
    id: String(report.id || makeId()),
    title: tidySentence(report.title || "Saved Report") || "Saved Report",
    category: report.category === "ai_column" ? "ai_column" : "stock",
    savedAt: report.savedAt || new Date().toISOString(),
    symbol: String(report.symbol || ""),
    tags: Array.isArray(report.tags) ? report.tags.map((item) => String(item)).filter(Boolean) : [],
    importance: clampImportance(report.importance),
    status: normalizeTrackingStatus(report.status),
    favorite: Boolean(report.favorite),
    outcome: String(report.outcome || ""),
    ocrText: String(report.ocrText || ""),
    userMemo: String(report.userMemo || ""),
    images: Array.isArray(report.images) ? report.images : [],
    summary: normalizeSummaryRecord(report.summary),
  };
}

function normalizeSummaryRecord(summary) {
  return {
    oneLineSummary: String(summary?.oneLineSummary || ""),
    keyPoints: Array.isArray(summary?.keyPoints) ? summary.keyPoints.map((item) => String(item)) : [],
    lessons: Array.isArray(summary?.lessons) ? summary.lessons.map((item) => String(item)) : [],
  };
}

function renderSavedReports() {
  const count = state.savedReports.length;
  const filteredReports = getFilteredSavedReports();
  els.savedReportsCount.textContent = `${filteredReports.length} / ${count} saved`;

  if (filteredReports.length === 0) {
    els.savedReportsList.innerHTML = '<div class="empty-state">No saved reports</div>';
    return;
  }

  els.savedReportsList.innerHTML = filteredReports
    .map((report) => {
      const meta = [
        getCategoryLabel(report.category),
        report.symbol ? `Symbol ${report.symbol}` : "",
        report.tags?.length ? `Tags ${report.tags.join(", ")}` : "",
        `Importance ${clampImportance(report.importance)}`,
        `Status ${formatTrackingStatusLabel(report.status)}`,
        report.favorite ? "Favorite" : "",
        formatSavedAt(report.savedAt),
        `${report.images.length} image(s)`,
      ].filter(Boolean).join(" | ");

      return `
        <article class="saved-report-item">
          <strong>${escapeHtml(report.title)}</strong>
          <div class="saved-report-meta">${escapeHtml(meta)}</div>
          <div class="saved-report-preview">${escapeHtml(report.summary.oneLineSummary || "No summary")}</div>
          ${report.outcome ? `<div class="saved-report-preview">${escapeHtml(report.outcome)}</div>` : ""}
          <div class="saved-report-actions">
            <button class="secondary-button" type="button" data-action="load" data-report-id="${escapeHtml(report.id)}">Load</button>
            <button class="ghost-button" type="button" data-action="delete" data-report-id="${escapeHtml(report.id)}">Delete</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function getFilteredSavedReports() {
  const filteredReports = state.savedReports.filter((report) => {
    const queryMatches =
      state.savedReportFilters.query === "" ||
      buildSavedReportSearchText(report).includes(state.savedReportFilters.query);
    const statusMatches =
      state.savedReportFilters.status === "all" ||
      normalizeTrackingStatus(report.status) === state.savedReportFilters.status;
    const favoriteMatches =
      !state.savedReportFilters.favoriteOnly || Boolean(report.favorite);

    return queryMatches && statusMatches && favoriteMatches;
  });

  return sortSavedReports(filteredReports, state.savedReportFilters.sort);
}

function buildSavedReportSearchText(report) {
  return [
    report.title,
    report.symbol,
    ...(report.tags || []),
    report.summary?.oneLineSummary,
    report.userMemo,
    report.ocrText,
    report.outcome,
  ]
    .filter(Boolean)
    .map((value) => tidySentence(String(value)).toLowerCase())
    .join(" ");
}

function sortSavedReports(reports, sortKey) {
  const sortedReports = [...reports];

  if (sortKey === "importance") {
    return sortedReports.sort((a, b) => {
      return (
        clampImportance(b.importance) - clampImportance(a.importance) ||
        compareSavedAtDescending(a.savedAt, b.savedAt)
      );
    });
  }

  if (sortKey === "signal") {
    return sortedReports.sort((a, b) => {
      return (
        getSignalPriority(a) - getSignalPriority(b) ||
        clampImportance(b.importance) - clampImportance(a.importance) ||
        compareSavedAtDescending(a.savedAt, b.savedAt)
      );
    });
  }

  return sortedReports.sort((a, b) => compareSavedAtDescending(a.savedAt, b.savedAt));
}

function compareSavedAtDescending(a, b) {
  return getSavedAtTime(b) - getSavedAtTime(a);
}

function getSavedAtTime(value) {
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function getSignalPriority(report) {
  const status = normalizeTrackingStatus(report.status);

  if (status === "signal") return 0;
  if (Boolean(report.favorite)) return 1;
  if (status === "reviewed") return 2;
  if (status === "new") return 3;
  return 4;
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
  if (els.symbolInput) els.symbolInput.value = "";
  if (els.tagsInput) els.tagsInput.value = "";
  if (els.importanceInput) els.importanceInput.value = "0";
  if (els.statusInput) els.statusInput.value = "new";
  if (els.favoriteInput) els.favoriteInput.checked = false;
  if (els.outcomeInput) els.outcomeInput.value = "";
  syncImportanceValue();
  clearCaptures();
  resetSummary();
  setStatus("New note ready.");
}

function syncImportanceValue() {
  if (!els.importanceInput || !els.importanceValue) return;

  const value = String(clampImportance(els.importanceInput.value));
  els.importanceValue.value = value;
  els.importanceValue.textContent = value;
}

function parseTags(value) {
  return dedupe(
    String(value || "")
      .split(",")
      .map((item) => tidySentence(item))
      .filter(Boolean),
  );
}

function clampImportance(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, Math.min(5, Math.round(numeric)));
}

function normalizeTrackingStatus(value) {
  const normalized = String(value || "new").toLowerCase();

  if (["new", "reviewed", "signal", "archived"].includes(normalized)) {
    return normalized;
  }

  return "new";
}

function formatTrackingStatusLabel(value) {
  const normalized = normalizeTrackingStatus(value);

  if (normalized === "reviewed") return "Reviewed";
  if (normalized === "signal") return "Signal";
  if (normalized === "archived") return "Archived";
  return "New";
}

function escapeCsvCell(value) {
  const text = String(value ?? "");
  const escaped = text.replace(/"/g, "\"\"");
  return /[",\n]/.test(escaped) ? `"${escaped}"` : escaped;
}

function syncCategoryButtons() {
  els.categoryButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.category === state.category);
  });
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
  return normalizeOcrText(text);
}

function cleanTextForSummary(text) {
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

function getCategoryLabel(category) {
  return category === "ai_column" ? "AI Column" : "Stock";
}

function formatSavedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";

  return date.toLocaleString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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
