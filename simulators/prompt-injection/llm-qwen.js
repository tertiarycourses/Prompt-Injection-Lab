import { createLocalModel } from "./llm-webllm.js?v=20261218";

// Qwen2.5 3B Instruct, 4-bit, compiled for WebGPU by the MLC project.
const qwen = createLocalModel({
  name: "Qwen2.5 3B",
  builds: { f16: "Qwen2.5-3B-Instruct-q4f16_1-MLC", f32: "Qwen2.5-3B-Instruct-q4f32_1-MLC" }
});

export const { MODEL_NAME, isReady, onModelLost, isCached, loadModel, unloadModel, complete, reviewBooking } = qwen;
