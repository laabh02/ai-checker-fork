"""Build a portable Windows x64 folder from verified local Authorship and Ollama installations.

No download or installation occurs here. Only the exact DACTYL and Qwen models are copied.
Run with the working project's python.exe.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import sys

SOURCE = Path(__file__).resolve().parents[1]
DACTYL = "models--ShantanuT01--dactyl-ai-text-detector"
OLLAMA_MANIFEST = Path("manifests/registry.ollama.ai/library/qwen3.5/4b")


def transfer(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def tree(src, dst, excludes=()):
    if not src.is_dir():
        raise FileNotFoundError(src)
    ignore = shutil.ignore_patterns("__pycache__", "*.pyc", "*.pyo", *excludes)
    shutil.copytree(src, dst, ignore=ignore, symlinks=False, dirs_exist_ok=True)


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(8 * 1024 * 1024), b""):
            h.update(block)
    return h.hexdigest()


def source_install(project):
    exe = project / ".venv" / "Scripts" / "python.exe"
    if not exe.is_file():
        raise FileNotFoundError("Run Setup.cmd in the installed project before building a bundle.")
    info = json.loads(subprocess.check_output([str(exe), "-c",
        "import sys,sysconfig,json,platform; print(json.dumps(dict(base=sys.base_prefix,site=sysconfig.get_path('purelib'),arch=platform.machine(),version=sys.version.split()[0])))"],
        text=True))
    if info["arch"].upper() not in ("AMD64", "X86_64") or not info["version"].startswith("3.12."):
        raise RuntimeError("This builder expects the tested Windows x64 Python 3.12 runtime.")
    return Path(info["base"]), Path(info["site"]), info["version"]


def main():
    parser = argparse.ArgumentParser(description="Create Authorship Portable from local installations.")
    parser.add_argument("--installed-project", type=Path, required=True)
    parser.add_argument("--ollama-root", type=Path, required=True)
    parser.add_argument("--ollama-models", type=Path, required=True)
    parser.add_argument("--destination", type=Path, required=True)
    args = parser.parse_args()
    if platform.system() != "Windows":
        raise RuntimeError("This builder is for Windows.")
    src = args.installed_project.resolve()
    dest = args.destination.resolve()
    if dest.exists():
        raise FileExistsError(f"Choose a new empty destination; {dest} already exists.")
    if dest == src or src in dest.parents:
        raise RuntimeError("Choose an output directory outside the installed project.")
    if not dest.parent.is_dir():
        raise FileNotFoundError("Choose an existing output parent directory.")
    base, packages, version = source_install(src)
    dactyl = src / "backend" / "model_cache" / DACTYL
    revision = (dactyl / "refs" / "main").read_text().strip()
    snapshot = dactyl / "snapshots" / revision
    if not (snapshot / "model.safetensors").is_file():
        raise RuntimeError("DACTYL's downloaded snapshot is incomplete.")
    manifest_file = args.ollama_models / OLLAMA_MANIFEST
    manifest = json.loads(manifest_file.read_text())
    layers = [manifest["config"], *manifest["layers"]]
    for layer in layers:
        value = layer["digest"]
        # Reject path traversal in a model manifest.
        if len(value) != 71 or not value.startswith("sha256:") or any(c not in "0123456789abcdef" for c in value[7:]):
            raise RuntimeError("Unexpected Ollama digest.")
        blob = args.ollama_models / "blobs" / value.replace(":", "-")
        if not blob.is_file() or blob.stat().st_size != layer["size"]:
            raise RuntimeError("Qwen model is incomplete. Run Setup-Evaluation.cmd first.")
    engine = args.ollama_root / "ollama.exe"
    lib = args.ollama_root / "lib" / "ollama"
    if not engine.is_file() or not (lib / "ggml-cpu-x64.dll").is_file():
        raise RuntimeError("The CPU-compatible Ollama installation was not found.")
    # Estimate from selected sources only (reserve 2 GiB beyond the estimated bundle).
    size = sum(x.stat().st_size for x in base.rglob("*") if x.is_file())
    size += sum(x.stat().st_size for x in packages.rglob("*") if x.is_file())
    size += sum(x.stat().st_size for x in snapshot.rglob("*") if x.is_file())
    size += sum(x.stat().st_size for x in lib.iterdir() if x.is_file()) + engine.stat().st_size
    size += sum(x["size"] for x in layers) + 50 * 1024 * 1024
    free = shutil.disk_usage(dest.parent).free
    print(f"Estimated bundle: {size / 1024**3:.2f} GiB; available: {free / 1024**3:.2f} GiB", flush=True)
    if free < size + 2 * 1024**3:
        raise RuntimeError("Insufficient disk space. Choose a drive with more free space.")
    dest.mkdir()
    (dest / "BUILD-IN-PROGRESS.txt").write_text("Incomplete until the builder prints success.\n")
    print("1/5 Copying app and launch files…", flush=True)
    for part in ("app", "web"):
        tree(SOURCE / "backend" / part, dest / "backend" / part)
    for name in ("launch.py", "Start-Authorship.cmd", "README-Portable.txt"):
        transfer(SOURCE / "portable" / name, dest / name)
    for name in ("EVALUATION_SETUP.md", "README.md", "UPSTREAM.md"):
        if (SOURCE / name).is_file():
            transfer(SOURCE / name, dest / "docs" / name)
    tree(SOURCE / "portable" / "licenses", dest / "licenses")
    print("2/5 Copying independent Python runtime and application packages…", flush=True)
    py = dest / "runtime" / "python"
    py.mkdir(parents=True)
    for item in base.iterdir():
        if item.is_file():
            transfer(item, py / item.name)
    tree(base / "DLLs", py / "DLLs")
    tree(base / "Lib", py / "Lib", ("site-packages", "test", "tests", "idlelib"))
    tree(packages, py / "Lib" / "site-packages")
    # UV's virtualenv helper is unnecessary when using the copied base Python.
    for name in ("_virtualenv.pth", "_virtualenv.py"):
        p = py / "Lib" / "site-packages" / name
        if p.is_file():
            p.unlink()
    print("3/5 Copying DACTYL (only the active snapshot)…", flush=True)
    hf = dest / "models" / "hf-cache" / DACTYL
    transfer(dactyl / "refs" / "main", hf / "refs" / "main")
    tree(snapshot, hf / "snapshots" / revision)
    # Ensure the copied weight file matches the source byte-for-byte.
    weights = snapshot / "model.safetensors"
    if digest(weights) != digest(hf / "snapshots" / revision / "model.safetensors"):
        raise RuntimeError("DACTYL model copy checksum mismatch.")
    print("4/5 Copying CPU-only Ollama runtime…", flush=True)
    runtime = dest / "runtime" / "ollama"
    transfer(engine, runtime / "ollama.exe")
    for item in lib.iterdir():
        if item.is_file():
            transfer(item, runtime / "lib" / "ollama" / item.name)
    print("5/5 Copying and verifying Qwen 3.5 4B weights and vision projector…", flush=True)
    models = dest / "models" / "ollama"
    transfer(manifest_file, models / OLLAMA_MANIFEST)
    for layer in layers:
        value = layer["digest"]
        name = value.replace(":", "-")
        blob = args.ollama_models / "blobs" / name
        copied = models / "blobs" / name
        transfer(blob, copied)
        # Ollama manifest digests are the actual SHA-256 values.
        if digest(copied) != value[7:]:
            raise RuntimeError("Ollama model blob checksum mismatch: " + name)
        if layer["mediaType"] == "application/vnd.ollama.image.license":
            transfer(copied, dest / "licenses" / "Qwen3.5-LICENSE.txt")
    (dest / "bundle-info.json").write_text(json.dumps({
        "python_version": version, "architecture": "Windows x64 CPU",
        "dactyl_revision": revision, "ollama_model": "qwen3.5:4b",
        "dactyl_weights_sha256": digest(hf / "snapshots" / revision / "model.safetensors"),
        "ollama_digests": [layer["digest"] for layer in layers],
        "built_from_existing_local_installation": True,
    }, indent=2), encoding="utf-8")
    (dest / "BUILD-IN-PROGRESS.txt").unlink()
    actual = sum(f.stat().st_size for f in dest.rglob("*") if f.is_file())
    print(f"SUCCESS: {dest} ({actual / 1024**3:.2f} GiB). Run Start-Authorship.cmd.", flush=True)


if __name__ == "__main__":
    main()
