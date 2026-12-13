"""Fetch and convert the D&D 5e SRD spell list into a deduplicated lookup pack."""

from __future__ import annotations

import json
import re
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from .models import slugify

USER_AGENT = "initiative-tracker/2.0 (personal TTRPG tool)"
DND5E_SPELLS_URL = (
    "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en/5e-SRD-Spells.json"
)
SCHEMA_VERSION = 1


SPELL_SLUG_ALIASES: dict[str, str] = {
    "melf-s-acid-arrow": "acid-arrow",
    "melfs-acid-arrow": "acid-arrow",
    "eye-bite": "eyebite",
    "tasha-s-hideous-laughter": "hideous-laughter",
    "mordenkainen-s-faithful-hound": "faithful-hound",
    "mordenkainen-s-magnificent-mansion": "magnificent-mansion",
    "mordenkainen-s-private-sanctum": "private-sanctum",
    "mordenkainen-s-sword": "arcane-sword",
    "otiluke-s-freezing-sphere": "freezing-sphere",
    "otiluke-s-resilient-sphere": "resilient-sphere",
    "otto-s-irresistible-dance": "irresistible-dance",
    "evard-s-black-tentacles": "black-tentacles",
    "leomund-s-secret-chest": "secret-chest",
    "leomund-s-tiny-hut": "tiny-hut",
    "bigby-s-hand": "arcane-hand",
    "drawmij-s-instant-summons": "instant-summons",
    "nystul-s-magic-aura": "arcanists-magic-aura",
    "rary-s-telepathic-bond": "telepathic-bond",
    "tenser-s-floating-disk": "floating-disk",
}


def normalize_spell_slug(raw_name: str) -> str:
    """Normalize a monster's spell mention (e.g. 'mage armor*', 'fly (self only)') to an SRD slug."""
    cleaned = raw_name.strip()
    cleaned = re.sub(r"\([^)]*\)", "", cleaned)
    cleaned = cleaned.replace("*", "").replace("†", "").strip()
    cleaned = cleaned.replace("’", "'")
    slug = slugify(cleaned)
    return SPELL_SLUG_ALIASES.get(slug, slug)


def convert_srd_spell(raw: dict[str, Any]) -> tuple[str, dict[str, Any]] | None:
    name = str(raw.get("name") or "").strip()
    if not name:
        return None
    slug = str(raw.get("index") or normalize_spell_slug(name))
    school = raw.get("school")
    school_name = school.get("name", "") if isinstance(school, dict) else str(school or "")

    components_list = raw.get("components") or []
    components = ", ".join(str(c) for c in components_list) if isinstance(components_list, list) else str(components_list)

    desc_list = raw.get("desc") or []
    description = "\n\n".join(str(p).strip() for p in desc_list if p) if isinstance(desc_list, list) else str(desc_list)

    higher_list = raw.get("higher_level") or []
    higher_level = "\n".join(str(p).strip() for p in higher_list if p) if isinstance(higher_list, list) else str(higher_list)

    entry: dict[str, Any] = {
        "name": name,
        "level": int(raw.get("level") or 0),
        "school": school_name,
        "castingTime": str(raw.get("casting_time") or ""),
        "range": str(raw.get("range") or ""),
        "components": components,
        "duration": str(raw.get("duration") or ""),
        "concentration": bool(raw.get("concentration")),
        "ritual": bool(raw.get("ritual")),
        "description": description,
    }
    if higher_level:
        entry["higherLevel"] = higher_level
    return slug, entry


def load_or_fetch_5e_spells(cache_path: Path, refresh: bool = False) -> dict[str, dict[str, Any]]:
    raw_spells: list[dict[str, Any]] = []
    if cache_path.exists() and not refresh:
        try:
            raw_spells = json.loads(cache_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raw_spells = []

    if not raw_spells:
        req = urllib.request.Request(DND5E_SPELLS_URL, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw_spells = json.loads(resp.read().decode("utf-8"))
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(
            json.dumps(raw_spells, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )
        print(f"Fetched {len(raw_spells)} D&D 5e SRD spells to {cache_path}")

    spells_map: dict[str, dict[str, Any]] = {}
    for raw in raw_spells:
        if not isinstance(raw, dict):
            continue
        converted = convert_srd_spell(raw)
        if not converted:
            continue
        slug, entry = converted
        spells_map[slug] = entry
        # Also alias by normalized name slug if different from API index (e.g. 'blindness-deafness')
        alt_slug = normalize_spell_slug(entry["name"])
        spells_map.setdefault(alt_slug, entry)

    return spells_map


def wrap_spellbook(spells_map: dict[str, dict[str, Any]]) -> dict[str, Any]:
    return {
        "format": "initiative-tracker-spells",
        "schemaVersion": SCHEMA_VERSION,
        "system": "dnd5e",
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(spells_map),
        "spells": spells_map,
    }


def parse_5e_spellcasting_trait(name: str, raw_desc: str) -> dict[str, Any] | None:
    """Parse a 5e Spellcasting / Innate Spellcasting trait description into structured groups."""
    if not raw_desc:
        return None

    # Fix occasional missing newline before inline "3/day each:" / "1/day each:" in SRD dump
    normalized_desc = raw_desc.replace("\\n", "\n")
    normalized_desc = re.sub(
        r"(?<!\n)\s+(\d+\s*/\s*day(?:\s+each)?:)",
        r"\n\1",
        normalized_desc,
        flags=re.IGNORECASE,
    )
    lines = [line.strip() for line in normalized_desc.splitlines()]
    header_lines: list[str] = []
    footer_lines: list[str] = []
    groups: list[dict[str, Any]] = []

    # Matches lines like:
    #   • Cantrips (at will): light, sacred flame
    #   • 1st level (4 slots): bless, cure wounds
    #   At will: detect magic, light
    #   3/day each: feather fall, fly
    #   1/day: control weather
    group_pattern = re.compile(
        r"^[•*\-]?\s*((?:Cantrips|(?:\d+(?:st|nd|rd|th)\s+level)|At\s+will|\d+\s*/\s*day(?:\s+each)?)[^:]*):\s*(.+)$",
        re.IGNORECASE,
    )

    for line in lines:
        if not line:
            continue
        match = group_pattern.match(line)
        if match:
            label = match.group(1).strip()
            spell_list_raw = match.group(2).strip()
            spell_items: list[dict[str, str]] = []
            for part in re.split(r",\s*", spell_list_raw):
                item_text = part.strip().rstrip(".")
                if not item_text:
                    continue
                spell_items.append({
                    "name": item_text,
                    "slug": normalize_spell_slug(item_text),
                })
            if spell_items:
                groups.append({"label": label, "spells": spell_items})
        elif groups:
            footer_lines.append(line)
        else:
            header_lines.append(line)

    if not groups:
        return None

    block: dict[str, Any] = {
        "name": name,
        "header": " ".join(header_lines),
        "groups": groups,
    }
    if footer_lines:
        block["footer"] = " ".join(footer_lines)
    return block
