"""Install flclash-override.js into the active FlClash profile's override script.

Usage:
    python install.py [--content PATH]

The script backs up the existing script file under <scripts>/backups/ before
replacing it. Restart FlClash (or re-select the active profile) after installing
so the override is applied.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sqlite3
import sys
import tempfile
import time
from pathlib import Path


def default_clash_dir() -> Path:
    appdata = os.environ.get("APPDATA")
    if appdata:
        return Path(appdata) / "com.follow" / "clash"
    return Path.home() / "AppData" / "Roaming" / "com.follow" / "clash"


def current_profile_id(clash_dir: Path) -> int | None:
    """Read the active profile id FlClash stores in shared_preferences.json."""
    prefs_path = clash_dir / "shared_preferences.json"
    if not prefs_path.exists():
        return None
    try:
        prefs = json.loads(prefs_path.read_text(encoding="utf-8"))
        config = prefs.get("flutter.config")
        if isinstance(config, str):
            config = json.loads(config)
        if isinstance(config, dict) and config.get("currentProfileId") is not None:
            return int(config["currentProfileId"])
    except (OSError, ValueError, TypeError):
        return None
    return None


def active_script_id(clash_dir: Path, profile_id: int | None = None) -> int | None:
    db = clash_dir / "database.sqlite"
    if not db.exists():
        return None
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        for name in ("database.sqlite", "database.sqlite-wal", "database.sqlite-shm"):
            src = clash_dir / name
            if src.exists():
                shutil.copy2(src, tmp_path / name)
        try:
            con = sqlite3.connect(tmp_path / "database.sqlite")
        except sqlite3.Error:
            return None
        try:
            if profile_id is not None:
                row = con.execute(
                    "SELECT script_id FROM profiles WHERE id = ?", (profile_id,)
                ).fetchone()
                if row is not None:
                    return int(row[0]) if row[0] is not None else None
            row = con.execute(
                "SELECT script_id FROM profiles WHERE script_id IS NOT NULL ORDER BY id DESC LIMIT 1"
            ).fetchone()
        except sqlite3.Error:
            return None
        finally:
            con.close()
        return int(row[0]) if row and row[0] is not None else None


def resolve_target(clash_dir: Path) -> Path:
    scripts_dir = clash_dir / "scripts"
    if not scripts_dir.is_dir():
        raise SystemExit(f"FlClash scripts directory not found: {scripts_dir}")
    script_id = active_script_id(clash_dir, current_profile_id(clash_dir))
    if script_id is not None:
        return scripts_dir / f"{script_id}.js"
    candidates = sorted(scripts_dir.glob("*.js"))
    if len(candidates) == 1:
        return candidates[0]
    if not candidates:
        raise SystemExit(f"No override script found under {scripts_dir}")
    raise SystemExit(
        "Multiple override scripts found; pass an explicit target with --target. "
        f"Candidates: {', '.join(p.name for p in candidates)}"
    )


def main() -> int:
    workspace = Path(__file__).resolve().parent
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--content", type=Path, default=workspace / "flclash-override.js")
    parser.add_argument("--clash-dir", type=Path, default=default_clash_dir())
    parser.add_argument("--target", type=Path, default=None, help="Explicit target .js path")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    content: Path = args.content
    if not content.is_file():
        print(f"Content file not found: {content}", file=sys.stderr)
        return 1

    target = args.target if args.target else resolve_target(args.clash_dir)
    target.parent.mkdir(parents=True, exist_ok=True)
    print(f"Source : {content}")
    print(f"Target : {target}")

    if args.dry_run:
        return 0

    if target.exists():
        backups = target.parent / "backups"
        backups.mkdir(exist_ok=True)
        backup = backups / f"{target.name}.{time.strftime('%Y%m%d-%H%M%S')}.bak"
        shutil.copy2(target, backup)
        print(f"Backup : {backup}")

    shutil.copyfile(content, target)
    print("Installed. Restart FlClash or re-select the active profile to apply.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
