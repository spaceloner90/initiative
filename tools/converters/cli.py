"""Unified CLI for building structured Initiative Tracker compendium packs and manifest."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from .dnd5e import convert_dnd5e_file
from .pf2e import convert_pf2e_directory


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Compact JSON (no unnecessary whitespace) keeps static GitHub Pages downloads fast
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def build_all(
    dnd5e_source: Path | None,
    pf2e_core_dir: Path | None,
    out_dir: Path,
) -> list[dict[str, Any]]:
    manifest_packs: list[dict[str, Any]] = []

    if dnd5e_source and dnd5e_source.exists():
        entries = convert_dnd5e_file(dnd5e_source)
        out_file = out_dir / "dnd_5e.json"
        write_json(out_file, entries)
        manifest_packs.append({
            "id": "dnd_5e",
            "name": "D&D 5e SRD",
            "shortLabel": "D&D 5e",
            "system": "dnd5e",
            "file": "dnd_5e.json",
            "count": len(entries),
        })
        print(f"Built {out_file} ({len(entries)} entries, {out_file.stat().st_size:,} bytes)")

    if pf2e_core_dir and pf2e_core_dir.is_dir():
        entries = convert_pf2e_directory(pf2e_core_dir)
        out_file = out_dir / "pf2e_core.json"
        write_json(out_file, entries)
        manifest_packs.append({
            "id": "pf2e_core",
            "name": "PF2e Monster Core",
            "shortLabel": "PF2e",
            "system": "pf2e",
            "file": "pf2e_core.json",
            "count": len(entries),
        })
        print(f"Built {out_file} ({len(entries)} entries, {out_file.stat().st_size:,} bytes)")

    manifest_path = out_dir / "index.json"
    write_json(manifest_path, {"version": 1, "packs": manifest_packs})
    print(f"Wrote manifest {manifest_path} ({len(manifest_packs)} packs)")
    return manifest_packs


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Build structured compendium JSON packs for Initiative Tracker."
    )
    parser.add_argument(
        "--dnd5e",
        type=Path,
        default=Path("tools/data/dnd_5e_base.json"),
        help="Path to raw D&D 5e SRD monster JSON dump.",
    )
    parser.add_argument(
        "--pf2e-dir",
        type=Path,
        default=Path("pf2e-packs/pathfinder-monster-core"),
        help="Path to Foundry PF2e NPC directory.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=Path("public/compendiums"),
        help="Output directory for generated packs and index.json manifest.",
    )
    args = parser.parse_args()
    build_all(args.dnd5e, args.pf2e_dir, args.out_dir)


if __name__ == "__main__":
    main()
