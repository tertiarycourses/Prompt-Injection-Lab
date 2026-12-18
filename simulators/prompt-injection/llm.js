// Routes every live request to the model the learner picked. Each backend keeps its own module, queue and key:
//   llm-qwen.js      Qwen2.5 3B in this browser through WebLLM (no key; loaded on first use, it is large)
//   llm-luna.js      GPT-6 Luna through the OpenAI Responses API (learner's own key)
//   llm-deepseek.js  DeepSeek V4.1 Flash through the DeepSeek Chat Completions API (learner's own key)
import * as luna from "./llm-luna.js";
import * as deepseek from "./llm-deepseek.js";

export const MODELS = {
  qwen: {
    id: "qwen",
    name: "Qwen2.5 3B",
    kind: "local",
    provider: "In your browser",
    summary: "No API key · WebGPU · 1.8 GB download"
  },
  luna: {
    id: "luna",
    name: luna.MODEL_NAME,
    kind: "key",
    provider: "OpenAI",
    host: "api.openai.com",
    keyName: "an OpenAI API key",
    summary: "Your OpenAI key · billed per request",
    module: luna
  },
  deepseek: {
    id: "deepseek",
    name: deepseek.MODEL_NAME,
    kind: "key",
    provider: "DeepSeek",
    host: "api.deepseek.com",
    keyName: "a DeepSeek API key",
    summary: "Your DeepSeek key · billed per request",
    module: deepseek
  }
};
export const ORDER = ["qwen", "luna", "deepseek"];

let current = "qwen";
let qwenModule = null;
let qwenImport = null;

export const modelId = () => current;
export const model = (id = current) => MODELS[id];
export const modelName = () => MODELS[current].name;

export function setModel(id) {
  if (!MODELS[id]) return false;
  current = id;
  return true;
}

/** The Qwen backend pulls in WebLLM (about 7 MB of script), so it is fetched only when someone loads Qwen. */
export function qwen() {
  if (qwenModule) return Promise.resolve(qwenModule);
  qwenImport ??= import("./llm-qwen.js").then(module => (qwenModule = module)).finally(() => { qwenImport = null; });
  return qwenImport;
}
export const qwenLoaded = () => qwenModule;

export function isReady(id = current) {
  if (id === "qwen") return Boolean(qwenModule?.isReady());
  return MODELS[id].module.isReady();
}

function backend() {
  if (current === "qwen") {
    if (!qwenModule) throw new Error("Load Qwen2.5 3B before running live requests.");
    return qwenModule;
  }
  return MODELS[current].module;
}

export function complete(messages, options) {
  try {
    return backend().complete(messages, options);
  } catch (error) {
    return Promise.reject(error);
  }
}

export function reviewBooking(item) {
  try {
    return backend().reviewBooking(item);
  } catch (error) {
    return Promise.reject(error);
  }
}
