/**
 * ShopCite Client Application
 *
 * Polar.sh Checkout Setup ($19 one-time):
 * 1. Create a $19 one-time product on https://polar.sh
 * 2. Create a Checkout Link and set its Success URL to:
 *    https://YOUR-SITE.netlify.app/?unlock=success
 * 3. Paste the Checkout Link (e.g. https://buy.polar.sh/...) below:
 */
const CHECKOUT_URL = "";
const SESSION_KEY = "shopcite_last_scan_v1";

const ARTIFACT_META = {
  llmsTxt: {
    filename: "llms.txt",
    caption: "Upload this file to https://yourstore.com/llms.txt"
  },
  combinedJsonLd: {
    filename: "shopcite-schema.html",
    caption: "Paste inside <head> or product template in Shopify"
  },
  aiProductCopy: {
    filename: "ai-product-copy.md",
    caption: "Use as fact-dense product bullets and FAQ below the fold"
  },
  outreachPitch: {
    filename: "outreach-pitch.txt",
    caption: "Use when sending this store their audit preview (agencies & founders)"
  }
};

const state = {
  result: null,
  competitor: null,
  activeArtifact: "llmsTxt",
  unlocked: false
};

const el = {
  tabUrl: document.getElementById("tab-url"),
  tabPaste: document.getElementById("tab-paste"),
  urlForm: document.getElementById("url-scan-form"),
  pasteForm: document.getElementById("paste-scan-form"),
  urlInput: document.getElementById("url-input"),
  pasteStore: document.getElementById("paste-store"),
  pasteTitle: document.getElementById("paste-title"),
  pastePrice: document.getElementById("paste-price"),
  pasteDescription: document.getElementById("paste-description"),
  scanBtn: document.getElementById("scan-submit-btn"),
  pasteBtn: document.getElementById("paste-submit-btn"),
  statusBanner: document.getElementById("status-banner"),
  resultsSection: document.getElementById("results-section"),
  scoreValue: document.getElementById("score-value"),
  scoreGrade: document.getElementById("score-grade"),
  resultTitle: document.getElementById("result-product-title"),
  resultUrl: document.getElementById("result-store-url"),
  projectionNote: document.getElementById("projection-note"),
  beforeText: document.getElementById("before-text"),
  afterText: document.getElementById("after-text"),
  legendCompLabel: document.getElementById("legend-comp-label"),
  engineBars: document.getElementById("engine-bars"),
  radarWrap: document.getElementById("radar-wrap"),
  waterfallList: document.getElementById("waterfall-list"),
  competitorDeltaBadge: document.getElementById("competitor-delta-badge"),
  competitorSub: document.getElementById("competitor-sub"),
  competitorForm: document.getElementById("competitor-form"),
  competitorUrlInput: document.getElementById("competitor-url-input"),
  compareSubmitBtn: document.getElementById("compare-submit-btn"),
  comparePresetBtn: document.getElementById("compare-preset-btn"),
  clearCompetitorBtn: document.getElementById("clear-competitor-btn"),
  competitorStatus: document.getElementById("competitor-status"),
  rivalPrimaryScore: document.getElementById("rival-primary-score"),
  rivalPrimaryName: document.getElementById("rival-primary-name"),
  rivalCompTag: document.getElementById("rival-comp-tag"),
  rivalCompScore: document.getElementById("rival-comp-score"),
  rivalCompName: document.getElementById("rival-comp-name"),
  rivalFixScore: document.getElementById("rival-fix-score"),
  matrixCompCol: document.getElementById("matrix-comp-col"),
  matrixTbody: document.getElementById("matrix-tbody"),
  competitorTakeaway: document.getElementById("competitor-takeaway"),
  checksList: document.getElementById("checks-list"),
  artifactCaption: document.getElementById("artifact-caption"),
  artifactCode: document.getElementById("artifact-code"),
  codeWrapper: document.getElementById("code-wrapper"),
  lockOverlay: document.getElementById("lock-overlay"),
  copyBtn: document.getElementById("copy-artifact-btn"),
  downloadBtn: document.getElementById("download-artifact-btn"),
  unlockCtaBtn: document.getElementById("unlock-cta-btn"),
  unlockSubNote: document.getElementById("unlock-sub-note"),
  overlayUnlockBtn: document.getElementById("overlay-unlock-btn"),
  pricingUnlockBtn: document.getElementById("pricing-unlock-btn"),
  modal: document.getElementById("unlock-modal"),
  modalCheckoutLink: document.getElementById("modal-checkout-link"),
  modalDemoUnlockBtn: document.getElementById("modal-demo-unlock-btn"),
  modalCloseBtn: document.getElementById("modal-close-btn"),
  modalConfigNote: document.getElementById("modal-config-note")
};

function showStatus(message, type = "info") {
  el.statusBanner.textContent = message;
  el.statusBanner.className = `status-banner show ${type}`;
}

function clearStatus() {
  el.statusBanner.textContent = "";
  el.statusBanner.className = "status-banner";
}

function setMode(mode) {
  const isUrl = mode === "url";
  el.tabUrl.classList.toggle("active", isUrl);
  el.tabUrl.setAttribute("aria-selected", String(isUrl));
  el.tabPaste.classList.toggle("active", !isUrl);
  el.tabPaste.setAttribute("aria-selected", String(!isUrl));
  el.urlForm.classList.toggle("hidden", !isUrl);
  el.pasteForm.classList.toggle("hidden", isUrl);
  clearStatus();
}

function getArtifactText(key) {
  if (!state.result) return "";
  if (key === "outreachPitch") {
    const p = state.result.outreachPitch;
    return `SUBJECT: ${p.subject}\n\nSHORT DM (X / LinkedIn / Instagram):\n${p.dm}\n\nEMAIL:\n${p.email}`;
  }
  return state.result.fixPack[key] || "";
}

function renderArtifact() {
  if (!state.result) return;
  const key = state.activeArtifact;
  const meta = ARTIFACT_META[key];
  const fullText = getArtifactText(key);

  el.artifactCaption.textContent = meta.caption;

  document.querySelectorAll(".artifact-tab").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.artifact === key);
  });

  const isFreePreview = key === "outreachPitch" || state.unlocked;

  if (isFreePreview) {
    el.artifactCode.textContent = fullText;
    el.codeWrapper.classList.remove("locked");
    el.lockOverlay.classList.add("hidden");
    el.copyBtn.disabled = false;
    el.downloadBtn.disabled = false;
  } else {
    const lines = fullText.split("\n");
    const preview = lines.slice(0, 12).join("\n");
    el.artifactCode.textContent = `${preview}\n\n/* ... ${Math.max(
      lines.length - 12,
      4
    )} more lines ready in the full Fix Pack ... */`;
    el.codeWrapper.classList.add("locked");
    el.lockOverlay.classList.remove("hidden");
    el.copyBtn.disabled = true;
    el.downloadBtn.disabled = true;
  }

  if (state.unlocked) {
    el.unlockCtaBtn.textContent = "Fix Pack Unlocked ✓";
    el.unlockCtaBtn.classList.add("btn-unlocked");
    el.unlockCtaBtn.disabled = true;
    el.unlockSubNote.textContent = "Unlocked — copy or download any file below.";
  } else {
    el.unlockCtaBtn.textContent = "Unlock Full Fix Pack — $19";
    el.unlockCtaBtn.classList.remove("btn-unlocked");
    el.unlockCtaBtn.disabled = false;
    el.unlockSubNote.textContent = "One-time payment. Copy & download all files.";
  }
}

function showCompetitorStatus(message, type = "info") {
  el.competitorStatus.textContent = message;
  el.competitorStatus.className = `status-banner show ${type}`;
}

function clearCompetitorStatus() {
  el.competitorStatus.textContent = "";
  el.competitorStatus.className = "status-banner";
}

function getComparisonBaseline(result) {
  if (state.competitor) {
    return {
      isLiveRival: state.competitor.meta.scanMode === "live",
      isExampleRival: state.competitor.meta.scanMode !== "live",
      name: state.competitor.meta.storeName,
      shortName: state.competitor.meta.storeName,
      subtitle: state.competitor.meta.productTitle,
      score: state.competitor.score,
      checksMap: Object.fromEntries(state.competitor.checks.map((c) => [c.id, c.status])),
      engineMap: Object.fromEntries(state.competitor.engineScores.map((e) => [e.id, e.current])),
      radarMap: Object.fromEntries(state.competitor.radarAxes.map((r) => [r.id, r.current]))
    };
  }

  const bm = result.benchmark || {
    categoryAvgScore: 54,
    label: "Category Benchmark (Est.)",
    checks: {
      llms_txt: "fail",
      product_schema: "pass",
      faq_schema: "warn",
      structured_specs: "warn",
      policy_summary: "pass",
      meta_basics: "pass"
    }
  };
  const radarMap = Object.fromEntries(result.radarAxes.map((r) => [r.id, r.benchmarkAvg]));
  const engineMap = {
    chatgpt: 62,
    perplexity: 44,
    google_ai: 66,
    agents: 38
  };

  return {
    isLiveRival: false,
    isExampleRival: false,
    name: bm.label,
    shortName: "Benchmark",
    subtitle: "Modeled e-commerce average",
    score: bm.categoryAvgScore,
    checksMap: bm.checks,
    engineMap,
    radarMap
  };
}

function renderEngineBars(result, baseline) {
  el.legendCompLabel.textContent = baseline.isLiveRival || baseline.isExampleRival ? baseline.shortName : "Benchmark";
  el.engineBars.innerHTML = "";
  (result.engineScores || []).forEach((engine) => {
    const compVal = baseline.engineMap[engine.id] ?? 50;
    const row = document.createElement("div");
    row.className = "engine-row";
    row.innerHTML = `
      <div class="engine-row-head">
        <span class="engine-label">${escapeHtml(engine.label)}</span>
        <span class="engine-nums">${engine.current} → ${engine.projected}</span>
      </div>
      <div class="bar-stack">
        <div class="bar-track" title="Your store now: ${engine.current}/100">
          <div class="bar-fill current" style="width:${engine.current}%"></div>
        </div>
        <div class="bar-track" title="${escapeHtml(baseline.shortName)}: ${compVal}/100">
          <div class="bar-fill comp" style="width:${compVal}%"></div>
        </div>
        <div class="bar-track" title="After Fix Pack: ${engine.projected}/100">
          <div class="bar-fill fix" style="width:${engine.projected}%"></div>
        </div>
      </div>
    `;
    el.engineBars.appendChild(row);
  });
}

function renderRadarChart(result, baseline) {
  const axes = result.radarAxes || [];
  if (!axes.length) {
    el.radarWrap.innerHTML = "";
    return;
  }

  const cx = 130;
  const cy = 114;
  const maxR = 76;
  const count = axes.length;

  function point(index, valuePct) {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, valuePct)) / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  }

  function polyPoints(values) {
    return values
      .map((val, i) => point(i, val).map((n) => n.toFixed(1)).join(","))
      .join(" ");
  }

  const rings = [25, 50, 75, 100]
    .map(
      (level) =>
        `<polygon points="${polyPoints(axes.map(() => level))}" fill="none" stroke="#e3ded3" stroke-width="1" />`
    )
    .join("");

  const spokes = axes
    .map((_, i) => {
      const [x, y] = point(i, 100);
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e3ded3" stroke-width="1" />`;
    })
    .join("");

  const fixedPoly = polyPoints(axes.map((a) => a.projected));
  const compPoly = polyPoints(axes.map((a) => baseline.radarMap[a.id] ?? a.benchmarkAvg));
  const currentPoly = polyPoints(axes.map((a) => a.current));

  const labels = axes
    .map((a, i) => {
      const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
      const lr = maxR + 20;
      const x = cx + Math.cos(angle) * lr;
      const y = cy + Math.sin(angle) * lr;
      const cos = Math.cos(angle);
      const anchor = cos > 0.25 ? "start" : cos < -0.25 ? "end" : "middle";
      const dy = Math.sin(angle) < -0.5 ? "-2" : Math.sin(angle) > 0.5 ? "10" : "3";
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy="${dy}" text-anchor="${anchor}" class="radar-axis-label">${escapeHtml(a.label)}</text>`;
    })
    .join("");

  const dots = axes
    .map((a, i) => {
      const [x, y] = point(i, a.current);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#b84a24" />`;
    })
    .join("");

  el.radarWrap.innerHTML = `
    <svg class="radar-svg" viewBox="-46 -10 352 248" role="img" aria-label="6-signal readiness radar">
      ${rings}
      ${spokes}
      <polygon points="${fixedPoly}" fill="rgba(19,111,79,0.10)" stroke="#136f4f" stroke-width="1.6" />
      <polygon points="${compPoly}" fill="rgba(100,116,139,0.08)" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 3" />
      <polygon points="${currentPoly}" fill="rgba(184,74,36,0.22)" stroke="#b84a24" stroke-width="2" />
      ${dots}
      ${labels}
    </svg>
  `;
}

function renderWaterfall(result) {
  el.waterfallList.innerHTML = "";

  const startRow = document.createElement("div");
  startRow.className = "wf-row";
  startRow.innerHTML = `
    <span class="wf-label">Current</span>
    <div class="wf-track">
      <div class="wf-bar base" style="left:0%;width:${result.score}%"></div>
    </div>
    <span class="wf-val">${result.score}</span>
  `;
  el.waterfallList.appendChild(startRow);

  (result.fixImpact || []).forEach((step) => {
    if (step.gain <= 0) return;
    const row = document.createElement("div");
    row.className = "wf-row";
    row.innerHTML = `
      <span class="wf-label" title="${escapeHtml(step.label)}">${escapeHtml(step.label)}</span>
      <div class="wf-track">
        <div class="wf-bar gain" style="left:${step.from}%;width:${Math.max(step.gain, 2)}%"></div>
      </div>
      <span class="wf-val gain">+${step.gain}</span>
    `;
    el.waterfallList.appendChild(row);
  });

  const endRow = document.createElement("div");
  endRow.className = "wf-row";
  endRow.innerHTML = `
    <span class="wf-label"><strong>After Fix</strong></span>
    <div class="wf-track">
      <div class="wf-bar total" style="left:0%;width:${result.projectedScore}%"></div>
    </div>
    <span class="wf-val"><strong>${result.projectedScore}</strong></span>
  `;
  el.waterfallList.appendChild(endRow);
}

function renderCompetitorPanel(result, baseline) {
  const delta = result.score - baseline.score;
  const deltaAbs = Math.abs(delta);

  if (baseline.isLiveRival) {
    el.competitorSub.textContent = `Live head-to-head scan comparing your store against ${baseline.name} (${state.competitor.meta.url}).`;
    el.rivalCompTag.textContent = "Live Competitor";
    el.matrixCompCol.textContent = baseline.shortName;
  } else if (baseline.isExampleRival) {
    el.competitorSub.textContent = `Comparing against example category rival ${baseline.name}. Paste any real URL above for a live scan.`;
    el.rivalCompTag.textContent = "Example Rival";
    el.matrixCompCol.textContent = baseline.shortName;
  } else {
    el.competitorSub.textContent =
      result.benchmark?.note ||
      "Showing modeled category benchmark. Enter a rival product URL above for a live head-to-head scan.";
    el.rivalCompTag.textContent = "Est. Benchmark";
    el.matrixCompCol.textContent = "Category Avg";
  }

  if (delta < 0) {
    el.competitorDeltaBadge.textContent = `${deltaAbs} pts behind`;
    el.competitorDeltaBadge.className = "delta-badge behind";
  } else if (delta > 0) {
    el.competitorDeltaBadge.textContent = `+${deltaAbs} pts ahead`;
    el.competitorDeltaBadge.className = "delta-badge ahead";
  } else {
    el.competitorDeltaBadge.textContent = "Tied score";
    el.competitorDeltaBadge.className = "delta-badge";
  }

  el.rivalPrimaryScore.textContent = result.score;
  el.rivalPrimaryName.textContent = result.meta.storeName;
  el.rivalCompScore.textContent = baseline.score;
  el.rivalCompName.textContent = baseline.subtitle;
  el.rivalFixScore.textContent = result.projectedScore;

  // Toggle quick buttons
  const hasPreset = Boolean(result.presetCompetitor);
  el.comparePresetBtn.classList.toggle("hidden", !hasPreset || Boolean(state.competitor));
  if (hasPreset) {
    el.comparePresetBtn.textContent = `Compare Example Rival (${result.presetCompetitor.meta.storeName})`;
  }
  el.clearCompetitorBtn.classList.toggle("hidden", !state.competitor);

  // Build matrix rows
  el.matrixTbody.innerHTML = "";
  const rivalAdvantages = [];
  result.checks.forEach((check) => {
    const rivalStatus = baseline.checksMap[check.id] || "warn";
    const gain =
      check.status === "pass"
        ? "0 pts"
        : check.status === "warn"
          ? `+${check.weight - Math.round(check.weight * 0.45)} pts`
          : `+${check.weight} pts`;

    const rank = { fail: 0, warn: 1, pass: 2 };
    if (rank[rivalStatus] > rank[check.status]) {
      rivalAdvantages.push(check.label);
    }

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="matrix-signal-name">${escapeHtml(check.label)}</td>
      <td><span class="check-badge ${check.status}">${check.status}</span></td>
      <td><span class="check-badge ${rivalStatus}">${rivalStatus}</span></td>
      <td><span class="check-badge pass">pass</span></td>
      <td class="matrix-impact">${gain}</td>
    `;
    el.matrixTbody.appendChild(tr);
  });

  if (rivalAdvantages.length > 0) {
    const projectedDelta = result.projectedScore - baseline.score;
    const outcomeText =
      projectedDelta > 0
        ? `ahead by +${projectedDelta} pts`
        : projectedDelta === 0
          ? `tying ${baseline.shortName}`
          : `cutting the gap from ${deltaAbs} pts down to ${Math.abs(projectedDelta)} pts`;
    el.competitorTakeaway.textContent = `Why ${baseline.shortName} scores higher: stronger ${rivalAdvantages
      .slice(0, 2)
      .join(" and ")}. Installing the ShopCite Fix Pack moves you to ${result.projectedScore}/100 — ${outcomeText}.`;
  } else {
    el.competitorTakeaway.textContent = `You match or lead ${baseline.shortName} on every tracked signal. Installing the Fix Pack pushes your store to ${result.projectedScore}/100 for stronger AI citation share.`;
  }
}

function renderVisualInsights() {
  if (!state.result) return;
  const baseline = getComparisonBaseline(state.result);
  renderEngineBars(state.result, baseline);
  renderRadarChart(state.result, baseline);
  renderWaterfall(state.result);
  renderCompetitorPanel(state.result, baseline);
}

function renderResults(result) {
  state.result = result;
  state.competitor = null;
  clearCompetitorStatus();

  el.scoreValue.innerHTML = `${result.score}<span>/100</span>`;
  el.scoreGrade.textContent = result.grade;
  el.scoreGrade.className = `score-grade ${
    result.score >= 80 ? "high" : result.score >= 55 ? "mid" : "low"
  }`;

  el.resultTitle.textContent = `${result.meta.storeName} — ${result.meta.productTitle}`;
  el.resultUrl.textContent = `${result.meta.url} (${
    result.meta.scanMode === "live"
      ? "live scan"
      : result.meta.scanMode === "paste"
        ? "pasted product copy"
        : "example store"
  })`;
  el.projectionNote.textContent = `Projected readiness after installing Fix Pack: ${result.projectedScore}/100`;

  el.beforeText.textContent = result.beforeAfter.before;
  el.afterText.textContent = result.beforeAfter.after;

  el.checksList.innerHTML = "";
  result.checks.forEach((check) => {
    const item = document.createElement("div");
    item.className = "check-item";
    item.innerHTML = `
      <div class="check-head">
        <span class="check-title">${escapeHtml(check.label)}</span>
        <span class="check-badge ${check.status}">${check.status}</span>
      </div>
      <p class="check-issue">${escapeHtml(check.issue)}</p>
    `;
    el.checksList.appendChild(item);
  });

  el.resultsSection.classList.add("visible");
  renderVisualInsights();
  renderArtifact();
  el.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function runScan(payload, triggerBtn, loadingLabel) {
  const originalLabel = triggerBtn ? triggerBtn.textContent : "";
  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.textContent = loadingLabel;
  }
  clearStatus();

  try {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const rawText = await res.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { error: `Server returned HTTP ${res.status}. Please try again or paste product copy.` };
    }
    if (!res.ok) {
      throw new Error(data.error || `Scan failed (HTTP ${res.status}).`);
    }
    renderResults(data);
    return true;
  } catch (err) {
    showStatus(err.message || "Scan failed. Try one of the example stores below.", "error");
    return false;
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.textContent = originalLabel;
    }
  }
}

function openUnlockModal() {
  if (CHECKOUT_URL) {
    el.modalCheckoutLink.href = CHECKOUT_URL;
    el.modalCheckoutLink.classList.remove("hidden");
    el.modalConfigNote.classList.add("hidden");
  } else {
    el.modalCheckoutLink.classList.add("hidden");
    el.modalConfigNote.classList.remove("hidden");
  }
  el.modal.classList.add("open");
}

function closeUnlockModal() {
  el.modal.classList.remove("open");
}

// Event Listeners
el.tabUrl.addEventListener("click", () => setMode("url"));
el.tabPaste.addEventListener("click", () => setMode("paste"));

el.urlForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const url = el.urlInput.value.trim();
  if (!url) return;
  runScan({ url }, el.scanBtn, "Scanning...");
});

el.pasteForm.addEventListener("submit", (e) => {
  e.preventDefault();
  runScan(
    {
      mode: "paste",
      storeName: el.pasteStore.value.trim(),
      productTitle: el.pasteTitle.value.trim(),
      price: el.pastePrice.value.trim(),
      description: el.pasteDescription.value.trim()
    },
    el.pasteBtn,
    "Generating..."
  );
});

document.querySelectorAll(".demo-chip").forEach((chip) => {
  chip.addEventListener("click", async () => {
    const demoId = chip.dataset.demo;
    showStatus(`Loading ${chip.textContent.trim()} example audit...`, "info");
    const ok = await runScan({ mode: "demo", demoId }, null, "");
    if (ok) clearStatus();
  });
});

document.querySelectorAll(".artifact-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    state.activeArtifact = tab.dataset.artifact;
    renderArtifact();
  });
});

el.copyBtn.addEventListener("click", async () => {
  const text = getArtifactText(state.activeArtifact);
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const prev = el.copyBtn.textContent;
    el.copyBtn.textContent = "Copied ✓";
    setTimeout(() => (el.copyBtn.textContent = prev), 1600);
  } catch {
    el.copyBtn.textContent = "Select & Copy";
  }
});

el.downloadBtn.addEventListener("click", () => {
  const text = getArtifactText(state.activeArtifact);
  if (!text) return;
  const { filename } = ARTIFACT_META[state.activeArtifact];
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  URL.revokeObjectURL(a.href);
  a.remove();
});

[el.unlockCtaBtn, el.overlayUnlockBtn, el.pricingUnlockBtn].forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!state.result) {
      document.getElementById("scanner").scrollIntoView({ behavior: "smooth" });
      showStatus("Run a free scan first to generate your store's Fix Pack.", "info");
      return;
    }
    openUnlockModal();
  });
});

el.modalDemoUnlockBtn.addEventListener("click", () => {
  state.unlocked = true;
  closeUnlockModal();
  renderArtifact();
});

el.modalCloseBtn.addEventListener("click", closeUnlockModal);
el.modal.addEventListener("click", (e) => {
  if (e.target === el.modal) closeUnlockModal();
});

// Competitor Comparison Listeners
el.competitorForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const competitorUrl = el.competitorUrlInput.value.trim();
  if (!competitorUrl || !state.result) return;

  const prevLabel = el.compareSubmitBtn.textContent;
  el.compareSubmitBtn.disabled = true;
  el.compareSubmitBtn.textContent = "Scanning...";
  clearCompetitorStatus();

  try {
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: competitorUrl })
    });
    const rawText = await res.text();
    let data = {};
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      data = { error: `Server returned HTTP ${res.status}. Could not scan competitor URL.` };
    }
    if (!res.ok) {
      throw new Error(data.error || `Competitor scan failed (HTTP ${res.status}).`);
    }
    state.competitor = data;
    renderVisualInsights();
    showCompetitorStatus(`Compared against ${data.meta.storeName} (${data.score}/100).`, "info");
  } catch (err) {
    showCompetitorStatus(err.message || "Could not scan competitor URL.", "error");
  } finally {
    el.compareSubmitBtn.disabled = false;
    el.compareSubmitBtn.textContent = prevLabel;
  }
});

el.comparePresetBtn.addEventListener("click", () => {
  if (!state.result?.presetCompetitor) return;
  state.competitor = state.result.presetCompetitor;
  renderVisualInsights();
  showCompetitorStatus(
    `Loaded example rival ${state.competitor.meta.storeName} (${state.competitor.score}/100).`,
    "info"
  );
});

el.clearCompetitorBtn.addEventListener("click", () => {
  state.competitor = null;
  el.competitorUrlInput.value = "";
  clearCompetitorStatus();
  renderVisualInsights();
});

el.modalCheckoutLink.addEventListener("click", () => {
  if (!state.result) return;
  try {
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ result: state.result, competitor: state.competitor })
    );
  } catch {
    // Ignore storage quota errors
  }
});

// Check URL query param ?unlock=success or ?checkout=success (for Polar.sh post-checkout redirect)
const params = new URLSearchParams(window.location.search);
if (params.get("unlock") === "success" || params.get("checkout") === "success") {
  state.unlocked = true;
  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.result) {
        state.result = parsed.result;
        state.competitor = parsed.competitor || null;
        renderResults(parsed.result);
        if (parsed.competitor) {
          state.competitor = parsed.competitor;
          renderVisualInsights();
        }
        showStatus("Payment confirmed — your full Fix Pack is unlocked and ready to copy or download.", "info");
      }
    }
  } catch {
    // Ignore malformed saved state
  }
}
