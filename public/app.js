/**
 * ShopCite Client Application
 *
 * To start accepting real USD payments globally (including from Pakistan),
 * create a $19 one-time product on Paddle, Polar.sh, Dodo Payments, Creem, or
 * Gumroad and paste its checkout URL below:
 */
const CHECKOUT_URL = "";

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
    el.unlockSubNote.textContent = "Demo unlock active — copy or download any file below.";
  } else {
    el.unlockCtaBtn.textContent = "Unlock Full Fix Pack — $19";
    el.unlockCtaBtn.classList.remove("btn-unlocked");
    el.unlockCtaBtn.disabled = false;
    el.unlockSubNote.textContent = "One-time payment. Copy & download all files.";
  }
}

function renderResults(result) {
  state.result = result;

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

// Check URL query param ?unlock=success (for post-checkout redirect)
if (new URLSearchParams(window.location.search).get("unlock") === "success") {
  state.unlocked = true;
}
