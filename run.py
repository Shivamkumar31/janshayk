"""Install dependencies on first launch, then run both local servers."""

import os, secrets, shutil, subprocess, sys, venv
from pathlib import Path

root = Path(__file__).resolve().parent
os.chdir(root)
npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
if not npm or sys.version_info < (3, 11):
    sys.exit("Install Node.js 22 or 24 with npm and Python 3.11+ first.")
python = root / (".venv/Scripts/python.exe" if os.name == "nt" else ".venv/bin/python")
if not python.exists():
    venv.create(root / ".venv", with_pip=True)
stamp = root / ".venv/installed.txt"
deps = Path("agent/requirements.txt").read_text()
if not stamp.exists() or stamp.read_text() != deps:
    subprocess.check_call(
        [str(python), "-m", "pip", "install", "-r", "agent/requirements.txt"]
    )
    stamp.write_text(deps)
if not Path("node_modules/next/package.json").exists():
    subprocess.check_call([npm, "ci"])
env = Path("agent/.env")
if not env.exists():
    env.write_text("OFFICER_KEY=" + secrets.token_hex(6) + "\n")
print("Local officer key is in agent/.env. Visit http://127.0.0.1:3000", flush=True)
api = subprocess.Popen(
    [str(python), "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000"],
    cwd="agent",
)
try:
    subprocess.call(
        [
            "node",
            "node_modules/next/dist/bin/next",
            "dev",
            "--webpack",
            "-H",
            "127.0.0.1",
            "-p",
            "3000",
        ]
    )
except KeyboardInterrupt:
    pass
finally:
    api.terminate()
    api.wait()
