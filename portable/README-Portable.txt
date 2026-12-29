AUTHORSHIP PORTABLE — Windows x64, CPU-only

START
1. Keep the entire folder together, including runtime, models and backend.
2. Double-click Start-Authorship.cmd. No separate Python or Ollama install, no
   model download, no API key. Your default web browser opens automatically.
3. Choose Mark answers or AI detection. Close the browser when done and press
   Ctrl+C in the launcher window to stop the local services.

You can move this folder to another compatible PC or an NTFS/exFAT USB drive.
Use at least 8 GB available disk space and preferably 16 GB RAM. CPU inference
can take a minute or longer. Keep the folder writable for local runtime state.
This build is Windows x64 only. It was not certified on a clean Windows install;
some PCs may require the Microsoft Visual C++ 2015–2022 x64 Redistributable if
native DLLs are missing. Chrome/Edge or another modern browser is required.

PRIVACY
The bundled services bind to 127.0.0.1 on the current device; Ollama cloud and
Hugging Face network downloads are disabled by the launcher. The packaged
model cache contains only DACTYL and Qwen 3.5 4B. Do not expose the app on the
internet without access controls. Authorship does not save student answer
photos; exported marking reports may contain student work. Logs and newly
generated runtime state are stored in the state folder.

AUTOMATIC MARKING
Choose Mark answers, then enter the question, maximum marks and student answer.
Automatic mode generates its own suggested answer and marking scheme before
marking. Own rubric mode supports a teacher-supplied marking scheme. No new
models or cloud APIs are required. Two AI calls can be slow on CPU.
Adapted from Liang Gou’s MIT-licensed AI Grader; notice in licenses/.

MARK SEVERAL ANSWERS
Approve a report, then click Next answer. The next student starts with the
same reviewed question and marking scheme, avoiding another generation call.
You can enter an optional student reference. The session exports approved
marks to CSV and all approved detailed reports to JSON. These items stay only
in this browser tab; export before refreshing or closing it.

TEACHER REVIEW
Verify any transcription against the original. Suggestions are not validated
grades; approve or correct every score yourself. DACTYL produces a model signal
only, never proof of AI authorship or an automatic grade deduction.
For instructional use, keep the bundled license notices and model attribution.

TROUBLESHOOTING
If the app doesn't start, check state\logs\authorship.log and state\logs\ollama.log.
From Command Prompt execute Start-Authorship.cmd --check for a readiness test
or Start-Authorship.cmd --check-inference for two actual model sanity checks.
