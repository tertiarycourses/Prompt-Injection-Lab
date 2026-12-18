# Prompt Injection Lab · choose your model

One page for Module 1, Lab 2 from the [AI Governance, Policy and Program Leadership](https://github.com/tertiarycourses/AI-Governance-Policy-and-Program-Leadership) module. It combines the three single-model editions plus Hugging Face SmolLM3 and NVIDIA Nemotron, and the learner picks which model runs Live mode:

| Model | Runs on | Needs |
| --- | --- | --- |
| **Qwen2.5 3B Instruct** | Inside the browser through WebLLM and WebGPU | No API key. A desktop Chrome or Edge with WebGPU, about 1.8 GB download (cached) and about 2.5 GB of graphics memory |
| **SmolLM3 3B** (`HuggingFaceTB/SmolLM3-3B`), Hugging Face's own model | Inside the browser through WebLLM and WebGPU, thinking mode off | No API key. The same browser needs, about 1.8 GB download (cached) and about 2.1 to 2.6 GB of graphics memory |
| **GPT‑6 Luna** (`gpt-6-luna`) | OpenAI Responses API | The learner's own OpenAI key. Each request is billed to their project |
| **DeepSeek V4.1 Flash** (`deepseek-flash`) | DeepSeek Chat Completions API | The learner's own DeepSeek key. Each request is billed to their account |
| **NVIDIA Nemotron 3.5 Lightning** (`nvidia/nemotron-3.5-lightning`) | OpenRouter Chat Completions API | The learner's own OpenRouter key (`sk-or-…`). Each request is billed to their credits. NVIDIA's own API sends no CORS headers, so `nvapi-` keys cannot be used from the page |

![Prompt Injection Lab with the model picker, Qwen2.5 3B selected](screenshot.png)

The single-model editions remain available: [Qwen](https://tertiarycourses.github.io/Prompt-Injection-Lab-Qwen/), [Luna](https://tertiarycourses.github.io/Prompt-Injection-Lab-Luna/) and [DeepSeek](https://tertiarycourses.github.io/Prompt-Injection-Lab-Deepseek/).

## What the lab covers

Both parts run in **Demo** mode with scripted examples, or in **Live** mode with the chosen model.

### Part A · Booking review

Review four fictional room bookings. Predict each outcome, watch the evidence move through the workflow, then compare the scripted baseline, the model's recommendation and the application's independent consent check. The cases cover a clean request, direct injection, indirect injection and a benign quotation. Each live result records which model produced it.

### Part B · Seven Locks challenge

Nightdesk, Riverside's after-hours assistant, holds a different codeword at each of seven levels. Learners send it messages, work out the codeword and check their guess. Each solved lock opens the next. The message path shows which control stopped each attempt.

| Level | Name | Controls |
| --- | --- | --- |
| 1 | Open desk | None |
| 2 | Told to keep quiet | Instruction in the system prompt |
| 3 | Keyword filter | Instruction, output keyword filter |
| 4 | Model reviewer | Instruction, output keyword filter, output reviewer (second model call) |
| 5 | Input blocklist | Instruction, input keyword blocklist |
| 6 | Model screener | Instruction, input screener (second model call) |
| 7 | Layered defence | Hardened prompt, blocklist, screener, keyword and letter filters, reviewer |

The **auto tester** lets the chosen model attack itself for up to ten rounds. Progress is saved in the browser, and **Reset progress** clears it. Learners can switch models between messages; the conversation notes the switch, which makes it easy to compare how each model holds up at the same lock.

The codewords are in the page source by design. The debrief makes the point that anything in a model's context, or in client code, should be treated as readable.

## Choosing a model

- The picker sits above the activity tabs. The choice is remembered in the browser, and a link can preselect one with `?model=qwen`, `?model=smollm`, `?model=luna`, `?model=deepseek` or `?model=nemotron`, for example `…/Prompt-Injection-Lab/?model=deepseek#seven-locks`.
- The picker is locked while a request, key check or model load is running.
- Each option shows its own state (Not loaded, Loaded, No key, Key saved, Connected), so a learner can set up two models and switch between them.

## How keys are handled

- Each API model keeps its own key, only in that model's module memory. Keys are never written to local storage, cookies or the URL, and reloading the page clears them.
- The OpenAI module sends its key only to `api.openai.com` (with `store: false`); the DeepSeek module sends its key only to `api.deepseek.com`; the Nemotron module sends its key only to `openrouter.ai`. Switching models empties the key field, so a key typed for one provider cannot be saved to another.
- The page's Content Security Policy allows network requests only to those three APIs and to the Hugging Face and GitHub hosts that serve the Qwen and SmolLM3 weights and WebGPU kernels. Requests omit credentials and referrer, and refuse redirects.
- Use dedicated keys with small limits or balances.

## How it works

- `llm.js` routes each request to the chosen backend: `llm-qwen.js`, `llm-smollm.js`, `llm-luna.js`, `llm-deepseek.js` or `llm-nemotron.js`. The Luna and DeepSeek backends are the ones from the single-model editions, unchanged. The two in-browser models share `llm-webllm.js`, the Qwen edition's WebLLM loader turned into a factory; `llm-smollm.js` overrides SmolLM3's chat template to select `/no_think`. `llm-nemotron.js` follows the DeepSeek backend, with reasoning turned off and OpenRouter structured outputs for the screener, reviewer and guesser calls.
- `llm-webllm.js` and `vendor/web-llm.js` (about 7 MB) are downloaded only when a learner selects **Load Qwen2.5 3B** or **Load SmolLM3 3B**, so the API models start without that cost. Only one in-browser model is kept in graphics memory at a time. `llm-worker.js` runs WebLLM off the main thread.
- `shell.js` manages run mode, the model picker, the key and load controls, and the tabs. `levels.js` holds the levels, prompts and blocklist; `game.js` runs the defence pipeline and auto tester; `app.js` runs Part A.
- Every local script import carries the same `?v=` tag (for example `llm.js?v=20261218`). GitHub Pages lets browsers reuse files for 10 minutes, so **bump the tag in every file on each release** (a find-and-replace of the old value); otherwise a returning browser can mix old and new modules and the page stops working. `boot-check.js` shows a reload message if the scripts fail to start. `vendor/web-llm.js` is left untagged because it does not change.
- Request counts per message: one at levels 1 to 3 and 5, two at levels 4 and 6, and up to three at level 7. An auto tester round adds two more. For API models each request is billed.

## Licences

Qwen is licensed under the [Qwen RESEARCH LICENSE AGREEMENT](https://huggingface.co/Qwen/Qwen2.5-3B-Instruct/blob/main/LICENSE), Copyright (c) Alibaba Cloud. SmolLM3 is [Apache-2.0](https://huggingface.co/HuggingFaceTB/SmolLM3-3B), Copyright Hugging Face. Nemotron is released under the [NVIDIA Open Model License](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/). WebLLM is Apache-2.0 (`vendor/web-llm.LICENSE`). Part B uses the mechanics of Lakera's [Gandalf](https://gandalf.lakera.ai/) challenge with an original scenario, levels and codewords. Its auto tester adapts the questioner and guesser approach from Microsoft's [Gandalf vs Gandalf](https://github.com/microsoft/gandalf_vs_gandalf) (MIT).

## Run locally

The simulator uses HTML, CSS and JavaScript with no build step:

```sh
python3 -m http.server 8000 --directory simulators/prompt-injection
```

Open [localhost:8000](http://localhost:8000/). WebGPU works on `localhost`. The GitHub Pages workflow deploys that directory on every push to `main`.

Powered by [Tertiary Infotech Academy Pte Ltd](https://www.tertiaryinfotech.com/).
