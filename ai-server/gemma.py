"""Gemma 4 on Modal: the AI behind Gabay.

Deploy:  .venv/Scripts/modal deploy ai-server/gemma.py

Modal rejects requests without a proxy auth token before they reach the GPU, so
strangers can't spend our credits. The server sleeps when idle and costs
nothing then; waking up takes a few minutes.
"""

import subprocess

import modal

MODEL = "RedHatAI/gemma-4-26B-A4B-it-FP8-dynamic"  # compressed to fit a 48 GB GPU
PORT = 8000
MINUTES = 60

app = modal.App("gabay-gemma")

image = (
    modal.Image.from_registry("nvidia/cuda:12.9.0-devel-ubuntu22.04", add_python="3.12")
    .entrypoint([])
    .uv_pip_install("vllm==0.21.0", "transformers==5.8.1")
    .env({"HF_XET_HIGH_PERFORMANCE": "1"})
)


@app.server(
    image=image,
    gpu="L40S",
    volumes={
        "/root/.cache/huggingface": modal.Volume.from_name("gabay-models", create_if_missing=True),
        "/root/.cache/vllm": modal.Volume.from_name("gabay-vllm-cache", create_if_missing=True),
    },
    port=PORT,
    startup_timeout=20 * MINUTES,  # the first start also downloads the model
    scaledown_window=3 * MINUTES,  # idle time is billed, so keep it short
    max_containers=1,  # never pay for more than one GPU
)
class Gemma:
    @modal.enter()
    def start(self):
        self.process = subprocess.Popen([
            "vllm", "serve", MODEL,
            "--served-model-name", "gemma",
            "--host", "0.0.0.0",
            "--port", str(PORT),
            "--max-model-len", "80000",
            "--gpu-memory-utilization", "0.92",
            "--limit-mm-per-prompt", '{"image": 0, "video": 0, "audio": 0}',
            "--reasoning-parser", "gemma4",
            "--enforce-eager",  # starts faster, answers a little slower
        ])

    @modal.exit()
    def stop(self):
        self.process.terminate()
