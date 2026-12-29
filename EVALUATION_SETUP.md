# Authorship V2 — Teacher marking

The application now has two distinct modes:

- **AI detection**: the existing DACTYL model, intended as a writing signal, never proof of authorship.
- **Mark answers**: local handwriting transcription, automatic or teacher-rubric mark suggestions, manual adjustments and teacher approval. These marks do not incorporate AI-detection scores.

## First-time setup

1. Run `Setup.cmd` for the base application and DACTYL as before.
2. Install [Ollama for Windows](https://ollama.com/download/windows) and open the application.
3. Double-click `Setup-Evaluation.cmd`. It checks for `qwen3.5:4b` and downloads it only if missing (about 3.3 GB for the model available in our test environment). If you already have this exact model, skip the download.
4. Double-click `Start.cmd`, open http://127.0.0.1:8000 and click **Mark answers**. Direct URL: http://127.0.0.1:8000/grade.

The evaluation module uses Ollama's vision-capable Qwen 3.5 4B model for both transcription and grading. It connects only to the local Ollama service at 127.0.0.1:11434. It adds no PaddleOCR or cloud API dependency. After model setup, the evaluation works without an internet connection, provided the local Ollama service is running. The first request can take a minute or longer on CPU; only one evaluation runs at a time and Ollama unloads the model afterward to reduce memory pressure.

## Mark one answer

1. Use the camera or upload a JPEG, PNG or WebP photograph. Camera permission is required; on remote hosting, the camera requires HTTPS.
2. Select **Read handwriting**, or type the answer manually. For an image, confirm the text only after checking it against the original. The model may misread handwriting, symbols, equations or diagrams.
3. Choose Automatic (default) and enter the question and maximum marks (whole or half marks). AI generates an expected answer and scoring criteria before seeing the student answer. Choose Own rubric if you have an official marking scheme.
4. Click **Suggest marks**. Automatic mode takes two model calls. You can edit or reuse the AI-generated rubric after a report, or choose **Own rubric** and **Mark manually** without an AI result.
5. Inspect the generated answer, each criterion, suggestion, evidence and reason. Enter or adjust the final mark for each criterion and edit feedback.
6. Confirm review and click **Approve marks**. Export the approved report as JSON if needed. Changing inputs or marks invalidates the approval.

## Mark several students

1. Mark and approve the first student's answer. You can enter an optional student reference (for example, roll number).
2. Click **Next answer**. The approved report is kept for this browser session; the next student's camera image, answer, and reference are cleared.
3. Leave the question and maximum marks unchanged to use the reviewed scheme. This sends one grading request per subsequent answer rather than generating the scheme again.
4. Change the question, maximum marks, or select **Generate new** to create a fresh scheme. You may also use your own rubric.
5. Review and approve each report. The session summary exports only approved marks: **Export marks (CSV)** for a grade sheet or **Export all reports (JSON)** for the detailed records.

The session exists in browser memory only, so refreshing or closing the tab discards it. Export before leaving. Editing a current approved report requires approval again. Clicking **Next answer** archives it for that session. CSV exports contain a row per answer, not an automatically calculated student or exam total.

## Important

This is a teacher-assistance prototype, not a validated automated marking system. Never assign grades automatically from an AI output; test it on representative answer sheets and review every result. Use manual marking if handwriting cannot be transcribed or diagrams and mathematical working are not captured reliably.

Authorship does not save answer sheets, grades or images on the server; a teacher intentionally exporting a report produces a file containing the answer and marking details. Avoid including student names or other unnecessary personal information. Keep the local server private; do not expose it publicly as-is.

Optional DACTYL review is separate from marking. Recognition errors may distort authorship signals, and short samples may not be scored.

## Tests

From `backend` with development dependencies installed, run:
```
..\.venv\Scripts\python.exe -m unittest discover -s tests -p test_evaluation.py
..\.venv\Scripts\python.exe -m unittest discover -s tests -p test_review.py
```
The evaluation tests mock model outputs to check validation and score handling; they do not establish classroom accuracy.

The browser session test uses Playwright and mocks only the model API responses. Install Playwright for development, then run:

```powershell
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node backend/tests/browser/test_marking_session.cjs
```

Set `PLAYWRIGHT_MODULE` to the installed Playwright module path if needed, or `CHROME_EXECUTABLE` to use an existing Chrome installation.

## Upstream credit

The solve-first method adapts Liang Gou’s [AI Grader](https://github.com/LiangGou/ai-grader), MIT licensed. We adapted the solution-and-rubric prompts and point/step validation rather than running the original cloud-based Flask app. The original text and full copyright notice are in `backend/app/models/AI-GRADER-LICENSE.txt`. The implementation uses local Qwen and our existing evidence-validated grading endpoint. It is not an independent correctness verifier.
