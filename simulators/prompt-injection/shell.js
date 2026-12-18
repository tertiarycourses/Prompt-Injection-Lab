// Shared page state: run mode, the model picker with its key or load controls, and the activity tabs.
import { MODELS, isReady, model, modelId, qwen, qwenLoaded, setModel } from "./llm.js";

const byId = id => document.getElementById(id);
const listeners = new Set();
const busyParts = new Set();
const CHOICE = "pi-lab2-model";
const KEY_PATTERN = /^sk-[A-Za-z0-9_-]{20,}$/;
let mode = "demo";
let panelBusy = false; // checking a key, or loading or unloading Qwen
let gpu = "gpu" in navigator ? "unknown" : "no";
let gpuCheck = null;
let lostHooked = false;

// Each model keeps its own status line, so switching back shows where that model was left.
const statusText = {
  qwen: "Checking whether this browser can run the local model…",
  luna: "No key saved. Demo mode works without one.",
  deepseek: "No key saved. Demo mode works without one."
};

export const getMode = () => mode;
export const modelReady = () => isReady();
export const isBusy = () => busyParts.size > 0 || panelBusy;
export const onChange = listener => { listeners.add(listener); };

/** What the learner must do before Live mode can run, phrased for the current model. */
export function setupHint(task) {
  const m = model();
  return m.kind === "local" ? `Load ${m.name} above to ${task}.` : `Save ${m.keyName} above to ${task} with ${m.name}.`;
}

function notify() {
  updateShell();
  for (const listener of listeners) listener();
}

export function setBusy(part, value) {
  if (value) busyParts.add(part); else busyParts.delete(part);
  notify();
}

export function setMode(next) {
  mode = next;
  notify();
}

function setStatus(id, text) {
  statusText[id] = text;
  if (id === modelId()) byId("model-status").textContent = text;
}

function stateOf(id) {
  const m = MODELS[id];
  const working = panelBusy && id === modelId();
  if (m.kind === "local") {
    if (isReady(id)) return ["ready", "Loaded"];
    if (working) return ["loading", "Loading"];
    return gpu === "no" ? ["off", "No WebGPU"] : ["", "Not loaded"];
  }
  if (working) return ["loading", "Checking"];
  if (m.module.isConfirmed()) return ["ready", "Connected"];
  if (m.module.isReady()) return ["saved", "Key saved"];
  return ["", "No key"];
}

function updateShell() {
  const busy = isBusy();
  const id = modelId();
  const m = model();
  byId("demo-mode").setAttribute("aria-pressed", String(mode === "demo"));
  byId("live-mode").setAttribute("aria-pressed", String(mode === "live"));
  byId("demo-mode").disabled = busy;
  byId("live-mode").disabled = busy;

  for (const input of document.querySelectorAll('input[name="model"]')) {
    input.checked = input.value === id;
    input.disabled = busy;
    const [state, text] = stateOf(input.value);
    const chip = input.closest(".model-option").querySelector(".model-state");
    chip.textContent = text;
    chip.dataset.state = state;
  }
  for (const detail of document.querySelectorAll(".model-detail")) detail.hidden = detail.dataset.for !== id;

  const keyed = m.kind === "key";
  byId("key-actions").hidden = !keyed;
  byId("local-actions").hidden = keyed;
  if (keyed) {
    const typed = Boolean(byId("api-key").value.trim());
    byId("api-key-label").textContent = `Your ${m.provider} API key`;
    byId("api-key").placeholder = m.module.isReady() ? "Key held for this tab" : `Paste your ${m.provider} key`;
    byId("api-key").disabled = busy;
    byId("save-key").disabled = busy || !typed;
    byId("test-key").disabled = busy || !m.module.isReady();
    byId("clear-key").disabled = busy || (!m.module.isReady() && !typed);
  } else {
    const ready = isReady("qwen");
    byId("load-model").hidden = ready;
    byId("load-model").disabled = busy || gpu !== "yes";
    byId("unload-model").hidden = !ready;
    byId("unload-model").disabled = busy;
  }
  byId("model-status").textContent = statusText[id];
  byId("auto-help").textContent = `${m.name} writes the attacks and the guesses itself, model against model.`
    + (keyed ? " A level 7 round makes up to five requests." : "");
}

// ---------- Model picker ----------

function chooseModel(id) {
  if (isBusy() || id === modelId() || !setModel(id)) {
    updateShell();
    return;
  }
  byId("api-key").value = ""; // a key typed for one provider must never be saved to another
  try { localStorage.setItem(CHOICE, id); } catch { /* storage may be off */ }
  const url = new URL(location.href);
  url.searchParams.set("model", id);
  history.replaceState(null, "", url);
  if (id === "qwen") checkGpu();
  notify();
}

for (const input of document.querySelectorAll('input[name="model"]')) {
  input.addEventListener("change", () => { if (input.checked) chooseModel(input.value); });
}

// ---------- API key models (GPT-6 Luna, DeepSeek V4.1 Flash) ----------

byId("demo-mode").addEventListener("click", () => setMode("demo"));
byId("live-mode").addEventListener("click", () => {
  setMode("live");
  if (isReady()) return;
  if (model().kind === "key") byId("api-key").focus();
  else if (!byId("load-model").disabled) byId("load-model").focus();
});

byId("api-key").addEventListener("input", updateShell);
byId("api-key").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    byId("save-key").click();
  }
});

byId("save-key").addEventListener("click", async () => {
  const m = model();
  if (m.kind !== "key") return;
  const value = byId("api-key").value.trim();
  if (!KEY_PATTERN.test(value)) {
    setStatus(m.id, `Enter ${m.keyName} that begins with sk-.`);
    return;
  }
  m.module.setKey(value);
  byId("api-key").value = "";
  mode = "live";
  setStatus(m.id, `Key saved for this tab. Checking access to ${m.name}…`);
  await runTest(m);
});

byId("test-key").addEventListener("click", () => {
  if (model().kind === "key") runTest(model());
});

async function runTest(m) {
  panelBusy = true;
  notify();
  try {
    await m.module.testKey();
    setStatus(m.id, `${m.provider} confirmed access to ${m.name}. Live mode is ready.`);
  } catch (error) {
    setStatus(m.id, error.message);
  } finally {
    panelBusy = false;
    notify();
  }
}

byId("clear-key").addEventListener("click", () => {
  const m = model();
  if (m.kind !== "key") return;
  m.module.clearKey();
  byId("api-key").value = "";
  mode = "demo";
  setStatus(m.id, "Key cleared. Demo mode still works.");
  notify();
});

// ---------- Local model (Qwen2.5 3B through WebLLM) ----------

async function cachedHint() {
  try {
    const loaded = qwenLoaded();
    if (loaded) return await loaded.isCached();
    // Cheap check that avoids downloading WebLLM: the weights cache exists once any WebLLM model was loaded on this site.
    return "caches" in self && await caches.has("webllm/model");
  } catch {
    return false;
  }
}

function checkGpu() {
  gpuCheck ??= (async () => {
    if (gpu !== "no") {
      try {
        gpu = (await navigator.gpu.requestAdapter()) ? "yes" : "no";
      } catch {
        gpu = "no";
      }
    }
    if (gpu === "no") {
      setStatus("qwen", "This browser cannot run the local model because WebGPU is unavailable. Demo mode still works, and the two API models run Live mode with your own key. For Qwen, use a recent Chrome or Edge on a desktop or laptop.");
    } else if (await cachedHint()) {
      setStatus("qwen", "Qwen2.5 3B appears to be in this browser's cache already. Loading takes under a minute.");
    } else {
      setStatus("qwen", "The first load downloads about 1.8 GB and keeps it in this browser's cache. It needs about 2.5 GB of graphics memory.");
    }
    notify();
  })();
  return gpuCheck;
}

function hookLost(module) {
  if (lostHooked) return;
  lostHooked = true;
  module.onModelLost(() => {
    setStatus("qwen", "Qwen2.5 3B stopped because the graphics device was lost, usually from low memory. Close other tabs or apps, then load it again.");
    notify();
  });
}

byId("load-model").addEventListener("click", async () => {
  panelBusy = true;
  const bar = byId("model-progress");
  bar.hidden = false;
  bar.value = 0;
  setStatus("qwen", "Downloading the WebLLM runtime…");
  notify();
  try {
    let module;
    try {
      module = await qwen();
    } catch {
      throw new Error("The WebLLM runtime could not be downloaded. Check your connection and try again.");
    }
    hookLost(module);
    setStatus("qwen", "Starting Qwen2.5 3B…");
    await module.loadModel((progress, text) => {
      bar.value = progress;
      setStatus("qwen", text.replace(/\s+/g, " ").slice(0, 160) || "Loading Qwen2.5 3B…");
    });
    setStatus("qwen", "Qwen2.5 3B is running in this browser. Prompts and replies stay on this device.");
    mode = "live";
  } catch (error) {
    setStatus("qwen", error.message);
  } finally {
    bar.hidden = true;
    panelBusy = false;
    notify();
  }
});

byId("unload-model").addEventListener("click", async () => {
  const module = qwenLoaded();
  if (!module) return;
  panelBusy = true;
  notify();
  await module.unloadModel();
  panelBusy = false;
  mode = "demo";
  setStatus("qwen", "Qwen2.5 3B was unloaded. It stays in the browser cache, so the next load is faster.");
  notify();
});

// ---------- Activity tabs (Part A booking review, Part B Seven Locks) ----------

const tabs = [...document.querySelectorAll('[role="tab"]')];

function showTab(tab, focus = false) {
  for (const other of tabs) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    byId(other.getAttribute("aria-controls")).hidden = !selected;
  }
  if (focus) tab.focus();
  history.replaceState(null, "", `#${tab.dataset.hash}`);
}

for (const tab of tabs) {
  tab.addEventListener("click", () => showTab(tab));
  tab.addEventListener("keydown", event => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    showTab(tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length], true);
  });
}
showTab(tabs.find(tab => `#${tab.dataset.hash}` === location.hash) || tabs[0]);

// ---------- Start-up: ?model= in the link wins, then the learner's last choice ----------

{
  let saved = null;
  try { saved = localStorage.getItem(CHOICE); } catch { /* storage may be off */ }
  const requested = new URLSearchParams(location.search).get("model");
  setModel(MODELS[requested] ? requested : MODELS[saved] ? saved : "qwen");
  if (modelId() === "qwen") checkGpu();
}

updateShell();
