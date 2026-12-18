// Runs the in-browser models (Qwen2.5 3B, SmolLM3 3B) with WebLLM 0.2.89 (vendor/web-llm.js, Apache-2.0) off the main thread.
import { WebWorkerMLCEngineHandler } from "./vendor/web-llm.js";

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = message => handler.onmessage(message);
