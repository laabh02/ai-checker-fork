# Upstream attribution and model

Authorship is adapted from [nilecui/detect_llm](https://github.com/nilecui/detect_llm). Its upstream README identifies the license as MIT; the upstream repository and supplied ZIP do not include a standalone LICENSE file. The original README is retained in [README_UPSTREAM.md](README_UPSTREAM.md), and the MIT license text is included in [LICENSE-UPSTREAM.txt](LICENSE-UPSTREAM.txt) with attribution to the upstream copyright holders.

The only active detector is [ShantanuT01/dactyl-ai-text-detector](https://huggingface.co/ShantanuT01/dactyl-ai-text-detector). Its model weights are downloaded separately during setup; no weights are redistributed.

The Three.js vendor files retain their [license](backend/web/vendor/THREE-LICENSE.txt).

The old upstream frontend and mock server are omitted; the current interface and real local detector are served by FastAPI.
