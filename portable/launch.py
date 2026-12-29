"""Self-contained Windows launch orchestrator. Runs only on loopback."""
from __future__ import annotations

import argparse
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import traceback
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent
PYTHON = ROOT / "runtime" / "python" / "python.exe"
OLLAMA = ROOT / "runtime" / "ollama" / "ollama.exe"
BACKEND = ROOT / "backend"
STATE = ROOT / "state"
OPEN = urllib.request.build_opener(urllib.request.ProxyHandler({}))


class IoCounters(ctypes.Structure):
    _fields_ = [(name, ctypes.c_ulonglong) for name in (
        "ReadOperationCount", "WriteOperationCount", "OtherOperationCount",
        "ReadTransferCount", "WriteTransferCount", "OtherTransferCount")]


class BasicLimit(ctypes.Structure):
    _fields_ = [("PerProcessUserTimeLimit", ctypes.c_longlong),
                ("PerJobUserTimeLimit", ctypes.c_longlong),
                ("LimitFlags", wintypes.DWORD),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", wintypes.DWORD),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", wintypes.DWORD),
                ("SchedulingClass", wintypes.DWORD)]


class ExtendedLimit(ctypes.Structure):
    _fields_ = [("BasicLimitInformation", BasicLimit), ("IoInfo", IoCounters),
                ("ProcessMemoryLimit", ctypes.c_size_t), ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t), ("PeakJobMemoryUsed", ctypes.c_size_t)]


class ChildJob:
    """Terminate our child process tree even if a Windows console is closed."""
    def __init__(self):
        self.handle = None
        self.children = []
        self.logs = []
        if os.name == "nt":
            self.kernel = ctypes.WinDLL("kernel32", use_last_error=True)
            self.kernel.CreateJobObjectW.argtypes = (ctypes.c_void_p, wintypes.LPCWSTR)
            self.kernel.CreateJobObjectW.restype = wintypes.HANDLE
            self.kernel.SetInformationJobObject.argtypes = (wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD)
            self.kernel.SetInformationJobObject.restype = wintypes.BOOL
            self.kernel.AssignProcessToJobObject.argtypes = (wintypes.HANDLE, wintypes.HANDLE)
            self.kernel.AssignProcessToJobObject.restype = wintypes.BOOL
            self.kernel.CloseHandle.argtypes = (wintypes.HANDLE,)
            self.kernel.CloseHandle.restype = wintypes.BOOL
            self.handle = self.kernel.CreateJobObjectW(None, None)
            if self.handle:
                limits = ExtendedLimit()
                limits.BasicLimitInformation.LimitFlags = 0x2000  # KILL_ON_JOB_CLOSE
                if not self.kernel.SetInformationJobObject(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
                    self.kernel.CloseHandle(self.handle)
                    self.handle = None

    def start(self, args, env, cwd, name):
        log = (STATE / "logs" / (name + ".log")).open("wb")
        self.logs.append(log)
        proc = subprocess.Popen([str(a) for a in args], cwd=str(cwd), env=env,
                                stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        self.children.append(proc)
        if self.handle and not self.kernel.AssignProcessToJobObject(self.handle, proc._handle):
            print("Note: process cleanup will use the normal shutdown path.", flush=True)
        return proc

    def close(self):
        if self.handle:
            self.kernel.CloseHandle(self.handle)
            self.handle = None
        for proc in reversed(self.children):
            if proc.poll() is None:
                # Only terminate our own process and its descendants.
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"],
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                else:
                    proc.terminate()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
        for log in self.logs:
            log.close()


def port(preferred=0):
    with socket.socket() as sock:
        try:
            sock.bind(("127.0.0.1", preferred))
        except OSError:
            sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def get(url, timeout=5):
    with OPEN.open(url, timeout=timeout) as response:
        return json.loads(response.read())


def post(url, payload, timeout=300):
    req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                                headers={"Content-Type": "application/json"}, method="POST")
    with OPEN.open(req, timeout=timeout) as response:
        return json.loads(response.read())


def wait_for(proc, url, timeout=55):
    expires = time.monotonic() + timeout
    while time.monotonic() < expires:
        if proc.poll() is not None:
            raise RuntimeError("A bundled service exited. Check state/logs for details.")
        try:
            return get(url, timeout=2)
        except (OSError, ValueError):
            time.sleep(.5)
    raise RuntimeError("The bundled service did not start. Check state/logs for details.")


def environment(ollama_port):
    env = os.environ.copy()
    for key in ("PYTHONHOME", "PYTHONPATH", "VIRTUAL_ENV", "HF_TOKEN", "HUGGING_FACE_HUB_TOKEN",
                "OLLAMA_API_KEY", "OLLAMA_TOKEN", "HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
        env.pop(key, None)
    # All caches and any newly generated Ollama state live inside this folder.
    home = STATE / "home"
    appdata = STATE / "appdata"
    localappdata = STATE / "localappdata"
    temp = STATE / "tmp"
    for d in (home, appdata, localappdata, temp, STATE / "logs", STATE / "hf"):
        d.mkdir(parents=True, exist_ok=True)
    env.update({
        "USERPROFILE": str(home), "HOME": str(home),
        "APPDATA": str(appdata), "LOCALAPPDATA": str(localappdata),
        "TEMP": str(temp), "TMP": str(temp),
        "PYTHONNOUSERSITE": "1", "PYTHONDONTWRITEBYTECODE": "1",
        "PYTHONUTF8": "1", "PYTHONUNBUFFERED": "1",
        "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1",
        "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HOME": str(STATE / "hf"),
        "TORCH_HOME": str(STATE / "torch"),
        "AUTHORSHIP_MODEL_CACHE": str(ROOT / "models" / "hf-cache"),
        "AUTHORSHIP_OLLAMA_PORT": str(ollama_port),
        "AUTHORSHIP_PORTABLE": "1",
        "OLLAMA_HOST": f"127.0.0.1:{ollama_port}",
        "OLLAMA_MODELS": str(ROOT / "models" / "ollama"),
        "OLLAMA_NO_CLOUD": "1", "OLLAMA_NUM_PARALLEL": "1", "OLLAMA_MAX_LOADED_MODELS": "1",
        "OLLAMA_KEEP_ALIVE": "0", "OLLAMA_DEBUG": "0", "OLLAMA_VULKAN": "0",
        "CUDA_VISIBLE_DEVICES": "-1", "HIP_VISIBLE_DEVICES": "-1", "ROCR_VISIBLE_DEVICES": "-1",
        "NO_PROXY": "localhost,127.0.0.1",
    })
    drive, subpath = os.path.splitdrive(str(home))
    env["HOMEDRIVE"], env["HOMEPATH"] = drive, subpath
    # Prefer the bundled binaries. No dependency on a Python or Ollama installation.
    env["PATH"] = os.pathsep.join([str(PYTHON.parent), str(PYTHON.parent / "DLLs"),
                                  str(OLLAMA.parent), env.get("SystemRoot", r"C:\Windows") + r"\System32",
                                  env.get("SystemRoot", r"C:\Windows")])
    return env


def check_files():
    if (ROOT / "BUILD-IN-PROGRESS.txt").exists():
        raise RuntimeError("The portable build is incomplete. Wait for the builder to finish.")
    if os.name != "nt":
        raise RuntimeError("This portable build is for 64-bit Windows.")
    if Path(sys.executable).resolve() != PYTHON.resolve():
        raise RuntimeError("Launch using Start-Authorship.cmd, not your system Python.")
    required = [PYTHON, OLLAMA, BACKEND / "app" / "main.py", BACKEND / "web" / "grade.html",
                ROOT / "models" / "hf-cache" / "models--ShantanuT01--dactyl-ai-text-detector" / "refs" / "main",
                ROOT / "models" / "ollama" / "manifests" / "registry.ollama.ai" / "library" / "qwen3.5" / "4b",
                ROOT / "runtime" / "python" / "Lib" / "site-packages" / "torch" / "lib" / "torch_cpu.dll"]
    for p in required:
        if not p.is_file():
            raise RuntimeError(f"Portable files are missing: {p.relative_to(ROOT)}. Copy the entire folder.")


def main():
    parser = argparse.ArgumentParser(description="Launch Authorship portable")
    parser.add_argument("--check", action="store_true", help="Start and check services without opening a browser")
    parser.add_argument("--check-inference", action="store_true", help="Also run a model smoke test")
    args = parser.parse_args()
    check_files()
    op = port(11439)
    wp = port(8000)
    env = environment(op)
    base = f"http://127.0.0.1:{wp}"
    job = ChildJob()
    try:
        print("Authorship Portable | starting the bundled local evaluator…", flush=True)
        ollama = job.start([OLLAMA, "serve"], env, OLLAMA.parent, "ollama")
        tags = wait_for(ollama, f"http://127.0.0.1:{op}/api/tags")
        names = [m.get("name") for m in tags.get("models", [])]
        if names != ["qwen3.5:4b"]:
            if "qwen3.5:4b" not in names:
                raise RuntimeError("The packaged Qwen model was not found.")
            raise RuntimeError("Unexpected model list. The portable folder should contain only Qwen.")
        app = job.start([PYTHON, "-I", "-B", "-m", "uvicorn", "app.main:app",
                         "--app-dir", BACKEND, "--host", "127.0.0.1", "--port", str(wp),
                         "--no-access-log"], env, BACKEND, "authorship")
        status = wait_for(app, base + "/api/v1/health")
        evaluation = get(base + "/api/v1/evaluation/health")
        if not status.get("runtime_available") or not evaluation.get("ready"):
            raise RuntimeError("One of the bundled AI runtimes is not ready.")
        with OPEN.open(base + "/grade", timeout=5) as response:
            if response.status != 200:
                raise RuntimeError("The marking page did not load.")
        print(f"Ready: {base} | both local runtimes found.", flush=True)
        if args.check or args.check_inference:
            print("Portable smoke check passed. Only the packaged model is visible.", flush=True)
            if args.check_inference:
                print("Testing DACTYL inference…", flush=True)
                prose = ("Photosynthesis is a vital process that occurs in the leaves of green plants. "
                         "The chlorophyll in their cells absorbs light from the sun, and the plant uses that "
                         "energy to create glucose from water and carbon dioxide. Oxygen is released from the "
                         "leaves into the atmosphere as a byproduct. The glucose supplies energy and helps "
                         "the plant build new tissues as it grows.")
                detection = post(base + "/api/v1/detect", {"text": prose})
                if detection.get("overall_score") is None:
                    raise RuntimeError("DACTYL smoke check returned no inference signal.")
                print("DACTYL returned a real signal:", detection["overall_score"], flush=True)
                print("Testing bundled Qwen grading…", flush=True)
                graded = post(base + "/api/v1/evaluation/grade", {
                    "question": "Which gas do plants absorb during photosynthesis?",
                    "reference": "Carbon dioxide.", "answer": "Plants absorb carbon dioxide.",
                    "criteria": [{"description": "Identifies carbon dioxide.", "max_marks": 1}]})
                if graded.get("suggested_total") != 1:
                    raise RuntimeError("Qwen did not return the expected sanity-check result.")
                print("Qwen returned a real 1/1 suggestion. Both inferences passed.", flush=True)
            return
        print("Keep this window open. Press Ctrl+C here to stop Authorship.", flush=True)
        webbrowser.open(base)
        while app.poll() is None and ollama.poll() is None:
            time.sleep(.8)
        raise RuntimeError("A local service stopped unexpectedly. See state/logs.")
    except KeyboardInterrupt:
        print("\nStopping Authorship…", flush=True)
    finally:
        job.close()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("\nAuthorship could not start:", exc, flush=True)
        traceback.print_exc()
        sys.exit(1)
