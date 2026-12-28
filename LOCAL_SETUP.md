# Authorship Review for Windows

The active interface is in backend/web. FastAPI serves it together with the DACTYL detector. The original React frontend and mock server are unused.

## Run locally

1. If DACTYL is already installed, skip setup. For a new install double-click Setup.cmd while online. Setup-DACTYL.cmd is an equivalent shortcut. Both install CPU dependencies and run one DACTYL inference test.
2. Double-click Start.cmd and open http://127.0.0.1:8000. After an update, stop any previous server with Ctrl+C before restarting. Reload the page.
3. Paste English prose or open a .txt file. The first scan loads the model into memory. Scans use local files. Exporting a report includes the submitted passages.

## How to interpret a result

DACTYL is the sole detector. Its 0-100 output is an uncalibrated signal. It cannot establish authorship or measure how much text came from AI. Low scores can miss AI writing. High scores can flag students' own work. Avoid using scores alone for penalties.

Answers under 50 words receive no score. The app keeps a whole answer together when it fits the 512-token limit, including special tokens. It otherwise looks for balanced sentence or paragraph breaks and scores each passage. If a safe split is impossible, shorten the input or remove unusual non-prose content. Overall scores are weighted by passage word count. Signals at or below 20 are low and at or above 80 are elevated. A mix of low and elevated passages gives an inconclusive reading. These cutoffs and the minimum length are product choices and need classroom validation.
