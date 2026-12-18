import { createLocalModel } from "./llm-webllm.js?v=20261218";

// SmolLM3 3B, Hugging Face's own open model (HuggingFaceTB/SmolLM3-3B, Apache-2.0), 4-bit, compiled for WebGPU by the MLC project.
//
// SmolLM3 is a hybrid reasoning model, and the MLC chat template always selects thinking mode. Thinking would use up the lab's short
// reply budgets, so this template selects /no_think and opens each reply with an empty think block, as Hugging Face's own chat
// template does in no-think mode. WebLLM replaces conv_template whole, so every field is given.
const smollm = createLocalModel({
  name: "SmolLM3 3B",
  builds: { f16: "SmolLM3-3B-q4f16_1-MLC", f32: "SmolLM3-3B-q4f32_1-MLC" },
  chatOpts: {
    conv_template: {
      name: "smollm3",
      system_template: "<|im_start|>system\n## Metadata\n\nKnowledge Cutoff Date: June 2025\nReasoning Mode: /no_think\n\n## Custom Instructions\n\n{system_message}\n\n",
      system_message: "You are a helpful AI assistant named SmolLM, trained by Hugging Face.",
      render_empty_system_message: true,
      system_prefix_token_ids: null,
      add_role_after_system_message: true,
      roles: {
        user: "<|im_start|>user",
        assistant: "<|im_start|>assistant\n<think>\n\n</think>"
      },
      role_templates: {
        user: "{user_message}",
        assistant: "{assistant_message}",
        tool: "{tool_message}"
      },
      messages: [],
      seps: ["<|im_end|>\n"],
      role_content_sep: "\n",
      role_empty_sep: "\n",
      stop_str: ["<|im_end|>"],
      stop_token_ids: [128012],
      strip_reasoning_in_history: false,
      function_string: "",
      use_function_calling: false
    }
  }
});

export const { MODEL_NAME, isReady, onModelLost, isCached, loadModel, unloadModel, complete, reviewBooking } = smollm;
