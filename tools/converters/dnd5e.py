"""D&D 5e SRD JSON -> Structured Initiative Tracker Compendium converter."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from .models import clean_html_to_text, parse_challenge, slugify
from .spells5e import parse_5e_spellcasting_trait

CR_TO_XP: dict[str, int] = {
    "0": 10, "1/8": 25, "1/4": 50, "1/2": 100,
    "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800,
    "6": 2300, "7": 2900, "8": 3900, "9": 5000, "10": 5900,
    "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000,
    "16": 15000, "17": 18000, "18": 20000, "19": 22000, "20": 25000,
    "21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000,
    "26": 90000, "27": 105000, "28": 120000, "29": 135000, "30": 155000,
}

SKILL_MAPPING: dict[str, str] = {
    "acrobatics": "Acrobatics",
    "animal_handling": "Animal Handling",
    "arcana": "Arcana",
    "athletics": "Athletics",
    "deception": "Deception",
    "history": "History",
    "insight": "Insight",
    "intimidation": "Intimidation",
    "investigation": "Investigation",
    "medicine": "Medicine",
    "nature": "Nature",
    "perception": "Perception",
    "performance": "Performance",
    "persuasion": "Persuasion",
    "religion": "Religion",
    "sleight_of_hand": "Sleight of Hand",
    "stealth": "Stealth",
    "survival": "Survival",
}

ABILITY_KEYS: tuple[tuple[str, str], ...] = (
    ("strength", "str"),
    ("dexterity", "dex"),
    ("constitution", "con"),
    ("intelligence", "int"),
    ("wisdom", "wis"),
    ("charisma", "cha"),
)


def ability_modifier(score: int) -> int:
    return math.floor((score - 10) / 2)


def proficiency_bonus_for_cr(cr_numeric: float) -> int:
    if cr_numeric < 5:
        return 2
    if cr_numeric <= 30:
        return 2 + math.floor((cr_numeric - 1) / 4)
    return max(9, math.ceil((cr_numeric - 10) / 4) + 4)


def _format_hit_dice(hit_dice: str | None, con_score: int | None) -> str:
    if not hit_dice:
        return ""
    if con_score is None:
        return hit_dice
    try:
        num_dice = int(hit_dice.split("d")[0])
        bonus = num_dice * ability_modifier(int(con_score))
        if bonus > 0:
            return f"{hit_dice} + {bonus}"
        if bonus < 0:
            return f"{hit_dice} - {abs(bonus)}"
        return hit_dice
    except (ValueError, TypeError):
        return hit_dice


def _convert_feature_list(items: Any) -> list[dict[str, str]]:
    if not isinstance(items, list):
        return []
    result: list[dict[str, str]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        name = str(item.get("name", "")).strip()
        desc = clean_html_to_text(str(item.get("desc", "")))
        if name or desc:
            result.append({"name": name or "Feature", "description": desc})
    return result


def convert_dnd5e_monster(raw: dict[str, Any]) -> dict[str, Any] | None:
    """Convert a single 5e SRD monster dict to structured CompendiumEntry format."""
    name = str(raw.get("name", "")).strip()
    if not name:
        return None

    hp = int(raw.get("hit_points") or 1)
    ac = int(raw.get("armor_class") or 10)
    dex = int(raw.get("dexterity") if isinstance(raw.get("dexterity"), (int, float)) else 10)
    con = int(raw.get("constitution") if isinstance(raw.get("constitution"), (int, float)) else 10)

    challenge = parse_challenge(raw.get("challenge_rating", "0"))
    xp = CR_TO_XP.get(challenge["label"], 0)
    pb = proficiency_bonus_for_cr(challenge["numeric"])

    abilities = {
        abbr: int(raw.get(full) if isinstance(raw.get(full), (int, float)) else 10)
        for full, abbr in ABILITY_KEYS
    }

    saves: dict[str, int] = {}
    for full, abbr in ABILITY_KEYS:
        val = raw.get(f"{full}_save")
        if val is not None and str(val).strip() != "":
            try:
                saves[abbr] = int(val)
            except (ValueError, TypeError):
                pass

    skills: dict[str, int] = {}
    for key, label in SKILL_MAPPING.items():
        val = raw.get(key)
        if val is not None and str(val).strip() != "":
            try:
                skills[label] = int(val)
            except (ValueError, TypeError):
                pass

    traits: list[dict[str, str]] = []
    spellcasting: list[dict[str, Any]] = []
    for item in raw.get("special_abilities") or []:
        if not isinstance(item, dict):
            continue
        t_name = str(item.get("name", "")).strip() or "Feature"
        t_desc = str(item.get("desc", ""))
        if "spellcasting" in t_name.lower():
            parsed_sc = parse_5e_spellcasting_trait(t_name, t_desc)
            if parsed_sc:
                spellcasting.append(parsed_sc)
                continue
        cleaned_desc = clean_html_to_text(t_desc)
        if t_name or cleaned_desc:
            traits.append({"name": t_name, "description": cleaned_desc})

    stat_block: dict[str, Any] = {
        "system": "dnd5e",
        "size": str(raw.get("size", "Medium")),
        "type": str(raw.get("type", "creature")),
        "subtype": str(raw.get("subtype") or ""),
        "alignment": str(raw.get("alignment", "unaligned")),
        "ac": ac,
        "hp": hp,
        "hitDice": _format_hit_dice(raw.get("hit_dice"), con),
        "speed": str(raw.get("speed", "30 ft.")),
        "abilities": abilities,
        "saves": saves,
        "skills": skills,
        "damageVulnerabilities": str(raw.get("damage_vulnerabilities") or ""),
        "damageResistances": str(raw.get("damage_resistances") or ""),
        "damageImmunities": str(raw.get("damage_immunities") or ""),
        "conditionImmunities": str(raw.get("condition_immunities") or ""),
        "senses": str(raw.get("senses") or ""),
        "languages": str(raw.get("languages") or ""),
        "xp": xp,
        "proficiencyBonus": pb,
        "traits": traits,
        "spellcasting": spellcasting,
        "actions": _convert_feature_list(raw.get("actions")),
        "reactions": _convert_feature_list(raw.get("reactions")),
        "legendaryActions": _convert_feature_list(raw.get("legendary_actions")),
    }

    return {
        "id": f"dnd5e:{slugify(name)}",
        "system": "dnd5e",
        "name": name,
        "hp": hp,
        "ac": ac,
        "initiativeBonus": ability_modifier(dex),
        "challenge": challenge,
        "statBlock": stat_block,
    }


def convert_dnd5e_file(input_path: Path) -> list[dict[str, Any]]:
    """Read a 5e SRD JSON dump and return sorted, deduplicated structured entries."""
    raw_list = json.loads(input_path.read_text(encoding="utf-8"))
    entries: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for raw in raw_list:
        if not isinstance(raw, dict):
            continue
        entry = convert_dnd5e_monster(raw)
        if not entry:
            continue
        base_id = entry["id"]
        unique_id = base_id
        suffix = 2
        while unique_id in seen_ids:
            unique_id = f"{base_id}-{suffix}"
            suffix += 1
        entry["id"] = unique_id
        seen_ids.add(unique_id)
        entries.append(entry)

    entries.sort(key=lambda item: item["name"].lower())
    return entries
