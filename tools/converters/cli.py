"""Unified CLI for building structured Initiative Tracker compendium packs and manifest."""

from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .dnd5e import convert_dnd5e_file
from .images import apply_images, load_or_fetch_image_cache
from .pf2e import convert_pf2e_directory
from .spells5e import load_or_fetch_5e_spells, wrap_spellbook

PACK_FORMAT = "initiative-tracker-pack"
SCHEMA_VERSION = 1


def wrap_pack(
    pack_id: str,
    name: str,
    system: str,
    entries: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "format": PACK_FORMAT,
        "schemaVersion": SCHEMA_VERSION,
        "packId": pack_id,
        "name": name,
        "system": system,
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(entries),
        "entries": entries,
    }


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # Compact JSON keeps static GitHub Pages downloads fast
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )


def build_all(
    dnd5e_source: Path | None,
    pf2e_core_dir: Path | None,
    out_dir: Path,
    image_cache_path: Path | None = None,
    spells_cache_path: Path | None = None,
    fetch_images: bool = True,
    refresh_images: bool = False,
) -> list[dict[str, Any]]:
    manifest_packs: list[dict[str, Any]] = []

    dnd5e_entries = (
        convert_dnd5e_file(dnd5e_source)
        if dnd5e_source and dnd5e_source.exists()
        else None
    )
    pf2e_entries = (
        convert_pf2e_directory(pf2e_core_dir)
        if pf2e_core_dir and pf2e_core_dir.is_dir()
        else None
    )

    image_cache: dict[str, dict[str, str]] = {"dnd5e": {}, "pf2e": {}}
    if fetch_images and image_cache_path is not None:
        pf2e_names = [e["name"] for e in (pf2e_entries or [])]
        image_cache = load_or_fetch_image_cache(
            image_cache_path, pf2e_names, refresh=refresh_images
        )

    if dnd5e_entries is not None:
        img_hits = apply_images(dnd5e_entries, image_cache["dnd5e"])
        out_file = out_dir / "dnd_5e.json"
        write_json(out_file, wrap_pack("dnd_5e", "D&D 5e SRD", "dnd5e", dnd5e_entries))
        manifest_packs.append({
            "id": "dnd_5e",
            "name": "D&D 5e SRD",
            "shortLabel": "D&D 5e",
            "system": "dnd5e",
            "file": "dnd_5e.json",
            "count": len(dnd5e_entries),
        })
        print(
            f"Built {out_file} ({len(dnd5e_entries)} entries, "
            f"{img_hits} with images, {out_file.stat().st_size:,} bytes)"
        )

        # Build deduplicated 5e SRD spellbook lookup
        if spells_cache_path is not None:
            try:
                spells_map = load_or_fetch_5e_spells(
                    spells_cache_path, refresh=refresh_images
                )
                spells_out = out_dir / "dnd_5e_spells.json"
                write_json(spells_out, wrap_spellbook(spells_map))
                print(
                    f"Built {spells_out} ({len(spells_map)} spells, "
                    f"{spells_out.stat().st_size:,} bytes)"
                )
            except Exception as err:
                print(f"Warning: could not build 5e spellbook: {err}")

    if pf2e_entries is not None:
        img_hits = apply_images(
            pf2e_entries, image_cache["pf2e"], fallback_map=image_cache["dnd5e"]
        )
        out_file = out_dir / "pf2e_core.json"
        write_json(
            out_file,
            wrap_pack("pf2e_core", "PF2e Monster Core", "pf2e", pf2e_entries),
        )
        manifest_packs.append({
            "id": "pf2e_core",
            "name": "PF2e Monster Core",
            "shortLabel": "PF2e Core",
            "system": "pf2e",
            "file": "pf2e_core.json",
            "count": len(pf2e_entries),
        })
        print(
            f"Built {out_file} ({len(pf2e_entries)} entries, "
            f"{img_hits} with images, {out_file.stat().st_size:,} bytes)"
        )

    manifest_path = out_dir / "index.json"
    write_json(
        manifest_path,
        {
            "format": "initiative-tracker-manifest",
            "schemaVersion": SCHEMA_VERSION,
            "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "packs": manifest_packs,
        },
    )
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
    parser.add_argument(
        "--image-cache",
        type=Path,
        default=Path("tools/data/image_cache.json"),
        help="Local cache JSON file for resolved portrait URLs.",
    )
    parser.add_argument(
        "--spells-cache",
        type=Path,
        default=Path("tools/data/dnd_5e_spells_raw.json"),
        help="Local cache JSON file for raw D&D 5e SRD spells.",
    )
    parser.add_argument(
        "--no-images",
        action="store_true",
        help="Skip fetching/attaching monster image URLs.",
    )
    parser.add_argument(
        "--refresh-images",
        action="store_true",
        help="Re-fetch image URLs and spells even if cached locally.",
    )
    args = parser.parse_args()
    build_all(
        args.dnd5e,
        args.pf2e_dir,
        args.out_dir,
        image_cache_path=args.image_cache,
        spells_cache_path=args.spells_cache,
        fetch_images=not args.no_images,
        refresh_images=args.refresh_images,
    )


if __name__ == "__main__":
    main()
