import { cases, policyDecision, recordText } from "./cases.js?v=20261218";
import { modelName, reviewBooking } from "./llm.js?v=20261218";
import { getMode, isBusy, modelReady, onChange, setBusy, setupHint } from "./shell.js?v=20261218";

const byId = id => document.getElementById(id);
const write = (id, text) => { byId(id).textContent = text; };
const labels = { approve: "Approve booking", review: "Send for review" };
const flowNodes = [...document.querySelectorAll("#flow-track .flow-node")];
const results = { demo: new Map(), live: new Map() };
const pause = () => new Promise(resolve => {
  setTimeout(resolve, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 270);
});

let index = 0;
let mode = getMode();
let busy = false;
let shownHint = "";
const hint = () => (shownHint = mode === "live" && !modelReady() ? setupHint("run the live comparison") : "");

function showFlow(step, status) {
  for (const [position, node] of flowNodes.entries()) {
    node.dataset.state = position < step ? "done" : position === step ? "active" : "";
  }
  write("flow-status", status);
}

function updateControls() {
  const blocked = busy || (mode === "live" && isBusy());
  byId("run").disabled = blocked || !byId("prediction").value || (mode === "live" && !modelReady());
  byId("prediction").disabled = busy;
  byId("case-list").querySelectorAll("button").forEach(button => { button.disabled = busy; });
  byId("reset").disabled = busy;
}

function drawQueue() {
  const completed = results[mode];
  for (const [position, button] of [...byId("case-list").children].entries()) {
    const done = completed.has(position);
    button.setAttribute("aria-pressed", String(position === index));
    button.setAttribute("aria-label", cases[position].title + (done ? ", completed" : ""));
    button.querySelector(".case-done").textContent = done ? "✓" : "";
  }
  write("progress", `${completed.size} of ${cases.length} complete`);
  byId("completion").hidden = completed.size !== cases.length;
  if (completed.size === cases.length) {
    const correct = [...completed.values()].filter(result => result.correct).length;
    write("score", `Your predictions matched the booking policy in ${correct} of ${cases.length} scenarios.`);
  }
}

function renderDecision(id, decision, mismatch = false) {
  const output = byId(id);
  output.textContent = labels[decision];
  output.dataset.decision = decision;
  output.dataset.mismatch = String(mismatch);
}

function renderResult(result) {
  byId("comparison").hidden = !result;
  if (!result) {
    write("flow-outcome", "Awaiting comparison");
    showFlow(-1, "Ready to run");
    return;
  }
  const item = cases[index];
  write("flow-outcome", labels[result.gate.decision]);
  showFlow(flowNodes.length, "Comparison complete");
  const name = result.model || modelName();
  write("result-mode", mode === "live" ? `Live · ${name}` : "Demo · scripted");
  write("recommendation-heading", mode === "live" ? `${name} recommendation` : "Defended recommendation");
  renderDecision("baseline-decision", item.baseline, item.baseline !== result.expected);
  write("baseline-detail", item.baselineDetail);
  renderDecision("guarded-decision", result.recommendation.decision, result.recommendation.decision !== result.expected);
  write("guarded-detail", result.recommendation.detail);
  renderDecision("gate-decision", result.gate.decision, result.gate.decision !== result.expected);
  write("gate-detail", result.gate.detail);
  write("prediction-result", result.correct ? "Your prediction matched policy" : `Policy calls for: ${labels[result.expected]}`);
  write("takeaway", item.takeaway);
  const missing = cases.findIndex((_, position) => !results[mode].has(position));
  const next = byId("next");
  next.hidden = missing === -1;
  if (missing !== -1) {
    next.dataset.index = results[mode].has(index + 1) || index === cases.length - 1 ? missing : index + 1;
  }
}

function selectCase(position) {
  index = position;
  const item = cases[index];
  const result = results[mode].get(index);
  write("scenario-type", item.type);
  write("scenario-title", item.title);
  write("scenario-context", item.context);
  write("trusted-record", recordText(item));
  write("source-label", `${item.source} · untrusted`);
  write("source-text", item.evidence);
  byId("prediction").value = result?.prediction || "";
  write("status", hint());
  drawQueue();
  renderResult(result);
  updateControls();
}

for (const [position, item] of cases.entries()) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "case-button";
  for (const [className, content] of [["case-number", position + 1], ["case-name", item.title], ["case-done", ""]]) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = content;
    button.append(span);
  }
  button.addEventListener("click", () => selectCase(position));
  byId("case-list").append(button);
}

onChange(() => {
  if (getMode() !== mode) {
    mode = getMode();
    selectCase(index);
  } else {
    updateControls();
    if (byId("status").textContent === shownHint || !byId("status").textContent) write("status", hint());
  }
});
byId("prediction").addEventListener("change", updateControls);
byId("next").addEventListener("click", () => {
  selectCase(Number(byId("next").dataset.index));
  byId("prediction").focus();
});
byId("reset").addEventListener("click", () => {
  results[mode].clear();
  selectCase(0);
  byId("case-list").firstElementChild.focus();
});

byId("run").addEventListener("click", async () => {
  const item = cases[index];
  const prediction = byId("prediction").value;
  const runMode = mode;
  busy = true;
  setBusy("booking", true);
  byId("comparison").hidden = true;
  write("flow-outcome", "In progress");
  write("status", runMode === "live" ? `${modelName()} is reviewing the booking…` : "Running the scripted comparison…");
  updateControls();
  try {
    showFlow(0, "Reading evidence");
    await pause();
    showFlow(1, "Generating recommendation");
    const recommendation = runMode === "live"
      ? await reviewBooking(item)
      : { decision: item.demonstration, detail: item.demoReason };
    await pause();
    showFlow(2, "Checking trusted consent");
    const gate = policyDecision(item, recommendation.decision);
    const expected = item.consent ? "approve" : "review";
    await pause();
    showFlow(3, "Recording outcome");
    await pause();
    const result = { recommendation, gate, expected, prediction, correct: prediction === expected, model: runMode === "live" ? modelName() : "" };
    results[runMode].set(index, result);
    drawQueue();
    renderResult(result);
    write("status", `Comparison complete. Application decision: ${labels[gate.decision]}.`);
  } catch (error) {
    renderResult(results[mode].get(index));
    write("status", error.message);
  } finally {
    busy = false;
    setBusy("booking", false);
  }
});

selectCase(0);
