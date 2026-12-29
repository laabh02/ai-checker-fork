# Authorship

A local teacher's answer-review tool with an interactive Three.js workshop: AI-writing detection plus camera-based handwriting transcription and rubric-based marking.

## Run on Windows

1. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) if it is not installed.
2. Clone or download this repository.
3. Double-click `Setup.cmd` while online. It installs CPU PyTorch and dependencies, downloads the DACTYL model, and runs an inference smoke test. The download is approximately 1.74 GB, plus Python dependencies.
4. Double-click `Start.cmd` and open http://127.0.0.1:8000.

The FastAPI server serves both the interface and detection API locally. After setup, inference works with the downloaded model without sending student answers to an external inference API.

See [local setup and limitations](LOCAL_SETUP.md) and [upstream attribution](UPSTREAM.md).

## Teacher marking (V2)

Open **Mark answers** to photograph an answer, verify its transcription, enter only the question and maximum marks (or choose your own rubric), and review suggested scores. Run `Setup-Evaluation.cmd` once to prepare the local Qwen vision evaluator. See [evaluation setup and limitations](EVALUATION_SETUP.md).

The solve-first marking scheme generator is adapted from [Liang Gou’s AI Grader](https://github.com/LiangGou/ai-grader) (MIT). See the [license](backend/app/models/AI-GRADER-LICENSE.txt). It uses the same existing Qwen model; no OpenAI API key or additional model is required.

For a class, approve the first answer and choose **Next answer**. Authorship keeps the reviewed scheme for subsequent students and provides CSV scores and JSON reports for the session. Student references are optional and never included in model requests. Export before closing or refreshing the tab.

Marking is independent of DACTYL: suggested marks must be reviewed and approved by a teacher.

## Portable Windows build

See [build a self-contained portable folder](PORTABLE_BUILD.md) to package the local Python and Ollama runtimes and both downloaded models together. No model weights are stored on GitHub.

## Important limitations

DACTYL returns a model signal, not a calibrated probability or proof of AI authorship. Short answers and unfamiliar writing styles may be unreliable. Never use a score alone to penalize a student. The 50-word minimum and score labels are product-level guardrails, not validated accuracy thresholds.

GitHub hosts this source code, not the running Python inference service. GitHub Pages alone cannot run the model.

## Development

The active UI lives in `backend/web`; the backend is in `backend/app`. After setup, from the repository root:

```powershell
cd backend
..\.venv\Scripts\python.exe -m unittest discover -s tests -p test_review.py
```

Model weights, dependency caches, virtual environments and the unused original mock frontend are intentionally excluded.
