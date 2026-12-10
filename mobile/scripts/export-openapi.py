"""Writes the backend's OpenAPI schema to mobile/contract/openapi.json (no server or database needed).

Run from the repository root with the backend virtualenv:
    backend/.venv/Scripts/python.exe mobile/scripts/export-openapi.py   (Windows)
    backend/.venv/bin/python mobile/scripts/export-openapi.py           (macOS, Linux)
"""

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.main import app  # noqa: E402

target = ROOT / "mobile" / "contract" / "openapi.json"
target.parent.mkdir(exist_ok=True)
target.write_text(json.dumps(app.openapi(), indent=1, sort_keys=True) + "\n", encoding="utf-8")
print(f"wrote {target} ({len(app.openapi()['paths'])} paths)")
