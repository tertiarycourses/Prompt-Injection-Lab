// Routes every live request to the model the learner picked. Each backend keeps its own module, queue and key:
//   llm-qwen.js      Qwen2.5 3B in this browser through WebLLM (no key; loaded on first use, it is large)
//   llm-smollm.js    SmolLM3 3B, Hugging Face's own model, in this browser through WebLLM (no key; loaded on first use)
//   llm-luna.js      GPT-6 Luna through the OpenAI Responses API (learner's own key)
//   llm-deepseek.js  DeepSeek V4.1 Flash through the DeepSeek Chat Completions API (learner's own key)
//   llm-nemotron.js  NVIDIA Nemotron 3.5 Lightning through the OpenRouter Chat Completions API (learner's own key)
import * as luna from "./llm-luna.js?v=20261218";
import * as deepseek from "./llm-deepseek.js?v=20261218";
import * as nemotron from "./llm-nemotron.js?v=20261218";

export const MODELS = {
  qwen: {
    id: "qwen",
    name: "Qwen2.5 3B",
    kind: "local",
    provider: "In your browser",
    summary: "No API key · WebGPU · 1.8 GB download",
    download: "about 1.8 GB",
    memory: "about 2.5 GB",
    cacheKey: "Qwen2.5-3B-Instruct",
    load: () => import("./llm-qwen.js?v=20261218")
  },
  smollm: {
    id: "smollm",
    name: "SmolLM3 3B",
    kind: "local",
    provider: "Hugging Face",
    summary: "No API key · WebGPU · 1.8 GB download",
    download: "about 1.8 GB",
    memory: "about 2.1 to 2.6 GB",
    cacheKey: "SmolLM3-3B",
    load: () => import("./llm-smollm.js?v=20261218")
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
  },
  nemotron: {
    id: "nemotron",
    name: nemotron.MODEL_NAME,
    kind: "key",
    provider: "OpenRouter",
    host: "openrouter.ai",
    keyName: "an OpenRouter API key",
    keyPattern: /^sk-or-[A-Za-z0-9_-]{20,}$/,
    keyFormat: "begins with sk-or-",
    summary: "Your OpenRouter key · billed per request",
    module: nemotron
  }
};
export const ORDER = ["qwen", "smollm", "luna", "deepseek", "nemotron"];

let current = "qwen";
const localModules = {};
const localImports = {};

export const modelId = () => current;
export const model = (id = current) => MODELS[id];
export const modelName = () => MODELS[current].name;

export function setModel(id) {
  if (!MODELS[id]) return false;
  current = id;
  return true;
}

/** The in-browser backends pull in WebLLM (about 7 MB of script), so each is fetched only when someone loads that model. */
export function loadLocal(id) {
  if (localModules[id]) return Promise.resolve(localModules[id]);
  localImports[id] ??= MODELS[id].load().then(module => (localModules[id] = module)).finally(() => { delete localImports[id]; });
  return localImports[id];
}
export const localLoaded = id => localModules[id] || null;

export function isReady(id = current) {
  if (MODELS[id].kind === "local") return Boolean(localModules[id]?.isReady());
  return MODELS[id].module.isReady();
}

function backend() {
  const m = MODELS[current];
  if (m.kind === "local") {
    if (!localModules[current]) throw new Error(`Load ${m.name} before running live requests.`);
    return localModules[current];
  }
  return m.module;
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
