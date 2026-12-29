# Build Authorship Portable (Windows x64)

The portable folder is a self-contained CPU-only distribution of Authorship V2. It contains Python 3.12, the installed application packages, DACTYL, the CPU Ollama executable and libraries, and the Qwen 3.5 4B model and projector. Model weights are deliberately not committed to GitHub.

Build from a machine where `Setup.cmd` and `Setup-Evaluation.cmd` have completed successfully. The builder copies only the two required models and does not download or install anything.

From the source repository, run (substitute your own paths):

```powershell
$installed = "C:\Path\To\Authorship"
& "$installed\.venv\Scripts\python.exe" portable\build_portable.py --installed-project "$installed" --ollama-root "$env:LOCALAPPDATA\Programs\Ollama" --ollama-models "$env:USERPROFILE\.ollama\models" --destination "D:\Authorship-Portable"
```

Choose a destination that does not exist on a writable drive with about 6 GiB of free space plus spare space. The builder checks disk usage and model checksums and copies third-party notices. Keep the folder structure together.

Double-click `Start-Authorship.cmd` inside the completed folder. No system Python or Ollama installation is used. The launcher starts both servers on loopback, opens the browser and stops its child processes on exit. Ollama cloud and Hugging Face downloads are disabled.

For a readiness check and two real model smoke tests, respectively:

```powershell
.\Start-Authorship.cmd --check
.\Start-Authorship.cmd --check-inference
```

The build is tested on Windows x64. A clean Windows installation has not been certified; a computer missing native runtime libraries may require the Microsoft Visual C++ 2015–2022 x64 Redistributable. A modern browser and preferably 16 GB RAM are recommended. The package is CPU-only and can take a minute or longer to infer.

For privacy, do not expose the local services publicly. Student work should be reviewed by teachers, not scored or penalized automatically.