"""Foundry VTT PF2e NPC JSON -> Structured Initiative Tracker Compendium converter."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from .models import clean_html_to_text, parse_challenge, slugify

PF2E_SIZE_MAP: dict[str, str] = {
    "tiny": "Tiny",
    "sm": "Small",
    "med": "Medium",
    "lg": "Large",
    "huge": "Huge",
    "grg": "Gargantuan",
}


def _action_cost_symbol(action_type: str | None, actions_value: Any) -> str:
    if action_type == "action":
        if actions_value == 1:
            return "[A]"
        if actions_value == 2:
            return "[AA]"
        if actions_value == 3:
            return "[AAA]"
        return f"[{actions_value}A]" if actions_value else "[A]"
    if action_type == "reaction":
        return "[R]"
    if action_type == "free":
        return "[F]"
    return ""


def _format_senses(senses: Any) -> list[str]:
    if not isinstance(senses, list):
        return []
    result: list[str] = []
    for sense in senses:
        if not isinstance(sense, dict):
            continue
        s_type = str(sense.get("type", "")).replace("-", " ").title()
        if not s_type:
            continue
        acuity = str(sense.get("acuity") or "").title()
        s_range = sense.get("range")
        label = f"{acuity} {s_type}".strip() if acuity else s_type
        if s_range:
            label += f" {s_range} ft."
        result.append(label)
    return result


def _format_iwr_list(items: Any) -> list[str]:
    if not isinstance(items, list):
        return []
    out: list[str] = []
    for item in items:
        if isinstance(item, str):
            out.append(item.replace("-", " ").title())
        elif isinstance(item, dict):
            t = str(item.get("type", "")).replace("-", " ").title()
            val = item.get("value")
            if t:
                out.append(f"{t} {val}".strip() if val is not None and val != "" else t)
    return out


def _format_speed(speed_data: dict[str, Any]) -> str:
    base = speed_data.get("value")
    parts: list[str] = []
    if base is not None:
        parts.append(f"{base} ft.")
    for other in speed_data.get("otherSpeeds") or []:
        if not isinstance(other, dict):
            continue
        o_type = str(other.get("type", "")).replace("-", " ")
        o_val = other.get("value")
        if o_type and o_val is not None:
            parts.append(f"{o_type} {o_val} ft.")
    return ", ".join(parts) or "25 ft."


def convert_pf2e_monster(raw: dict[str, Any]) -> dict[str, Any] | None:
    """Convert a single Foundry PF2e NPC JSON object to structured CompendiumEntry."""
    if raw.get("type") != "npc":
        return None

    name = str(raw.get("name", "")).strip()
    if not name:
        return None

    system = raw.get("system") or {}
    attributes = system.get("attributes") or {}
    details = system.get("details") or {}
    traits_block = system.get("traits") or {}
    perception_block = system.get("perception") or {}

    hp_data = attributes.get("hp") or {}
    hp_max = int(hp_data.get("max") or hp_data.get("value") or 1)
    hp_details = str(hp_data.get("details") or "").strip()

    ac_data = attributes.get("ac") or {}
    ac_val = int(ac_data.get("value") or 10)
    ac_details = str(ac_data.get("details") or "").strip()

    level_val = (details.get("level") or {}).get("value", 0)
    challenge = parse_challenge(level_val)
    perception_mod = int(perception_block.get("mod") or 0)

    size_code = (traits_block.get("size") or {}).get("value", "med")
    size = PF2E_SIZE_MAP.get(size_code, "Medium")
    rarity = str(traits_block.get("rarity") or "common").lower()
    raw_traits = traits_block.get("value") or []
    traits = [str(t).replace("-", " ").title() for t in raw_traits if t]

    abilities_raw = system.get("abilities") or {}
    abilities = {
        abbr: int((abilities_raw.get(abbr) or {}).get("mod") or 0)
        for abbr in ("str", "dex", "con", "int", "wis", "cha")
    }

    saves_raw = system.get("saves") or {}
    saves = {
        s: int((saves_raw.get(s) or {}).get("value") or 0)
        for s in ("fortitude", "reflex", "will")
    }

    skills_raw = system.get("skills") or {}
    skills: dict[str, int] = {}
    if isinstance(skills_raw, dict):
        for skill_key, skill_val in skills_raw.items():
            if isinstance(skill_val, dict) and skill_val.get("base") is not None:
                skills[skill_key.replace("-", " ").title()] = int(skill_val["base"])

    lang_block = details.get("languages") or {}
    languages = [str(l).replace("-", " ").title() for l in (lang_block.get("value") or []) if l]
    if lang_block.get("details"):
        languages.append(str(lang_block["details"]).strip())

    # Partition embedded items
    spellcasting_map: dict[str, dict[str, Any]] = {}
    strikes: list[dict[str, Any]] = []
    actions: list[dict[str, Any]] = []
    passives: list[dict[str, Any]] = []
    equipment: list[dict[str, Any]] = []

    items = raw.get("items") or []
    for item in items:
        if not isinstance(item, dict):
            continue
        i_type = item.get("type")
        i_sys = item.get("system") or {}
        if i_type == "spellcastingEntry":
            spelldc = i_sys.get("spelldc") or {}
            spellcasting_map[str(item.get("_id", ""))] = {
                "name": str(item.get("name", "Spellcasting")),
                "dc": spelldc.get("dc"),
                "attack": spelldc.get("value"),
                "spells": [],
            }

    for item in items:
        if not isinstance(item, dict):
            continue
        i_type = item.get("type")
        i_name = str(item.get("name", "Unknown")).strip()
        i_sys = item.get("system") or {}
        desc = clean_html_to_text((i_sys.get("description") or {}).get("value", ""))

        if i_type == "melee":
            bonus = int((i_sys.get("bonus") or {}).get("value") or 0)
            damage_rolls = i_sys.get("damageRolls") or {}
            damage_parts: list[str] = []
            if isinstance(damage_rolls, dict):
                for key in sorted(damage_rolls.keys()):
                    d = damage_rolls[key]
                    if isinstance(d, dict):
                        dmg = str(d.get("damage", "")).strip()
                        dtype = str(d.get("damageType", "")).strip()
                        if dmg:
                            damage_parts.append(f"{dmg} {dtype}".strip())
            item_traits = [
                str(t).replace("-", " ")
                for t in ((i_sys.get("traits") or {}).get("value") or [])
            ]
            weapon_type = (i_sys.get("weaponType") or {}).get("value", "melee")
            is_ranged = weapon_type == "ranged" or any(
                t.startswith(("range ", "thrown ")) for t in item_traits
            )
            strikes.append({
                "name": i_name,
                "attackType": "ranged" if is_ranged else "melee",
                "bonus": bonus,
                "damage": damage_parts,
                "traits": item_traits,
                "description": desc,
            })
        elif i_type == "action":
            action_type = (i_sys.get("actionType") or {}).get("value")
            actions_value = (i_sys.get("actions") or {}).get("value")
            if action_type == "passive":
                passives.append({"name": i_name, "description": desc})
            else:
                actions.append({
                    "name": i_name,
                    "actionCost": _action_cost_symbol(action_type, actions_value),
                    "description": desc,
                })
        elif i_type == "spell":
            loc_id = str((i_sys.get("location") or {}).get("value") or "")
            spell_obj = {
                "name": i_name,
                "level": int((i_sys.get("level") or {}).get("value") or 0),
                "time": str((i_sys.get("time") or {}).get("value") or ""),
                "range": str((i_sys.get("range") or {}).get("value") or ""),
                "target": str((i_sys.get("target") or {}).get("value") or ""),
                "description": desc,
            }
            if loc_id in spellcasting_map:
                spellcasting_map[loc_id]["spells"].append(spell_obj)
            else:
                passives.append({"name": i_name, "description": desc})
        elif i_type in ("weapon", "armor", "consumable", "equipment"):
            equipment.append({"name": i_name, "description": desc})

    spellcasting: list[dict[str, Any]] = []
    for entry in spellcasting_map.values():
        if entry["spells"]:
            entry["spells"].sort(key=lambda s: (-s["level"], s["name"].lower()))
            spellcasting.append(entry)

    stat_block: dict[str, Any] = {
        "system": "pf2e",
        "level": int(level_val) if isinstance(level_val, (int, float)) else 0,
        "size": size,
        "rarity": rarity,
        "traits": traits,
        "ac": ac_val,
        "acDetails": ac_details,
        "hp": hp_max,
        "hpDetails": hp_details,
        "perception": perception_mod,
        "senses": _format_senses(perception_block.get("senses")),
        "speed": _format_speed(attributes.get("speed") or {}),
        "abilities": abilities,
        "saves": saves,
        "skills": skills,
        "languages": languages,
        "immunities": _format_iwr_list(attributes.get("immunities")),
        "weaknesses": _format_iwr_list(attributes.get("weaknesses")),
        "resistances": _format_iwr_list(attributes.get("resistances")),
        "passives": passives,
        "strikes": strikes,
        "actions": actions,
        "spellcasting": spellcasting,
        "equipment": equipment,
        "publicNotes": clean_html_to_text(str(details.get("publicNotes") or "")),
    }

    return {
        "id": f"pf2e:{slugify(name)}",
        "system": "pf2e",
        "name": name,
        "hp": hp_max,
        "ac": ac_val,
        "initiativeBonus": perception_mod,
        "challenge": challenge,
        "statBlock": stat_block,
    }


def convert_pf2e_directory(input_dir: Path, limit: int | None = None) -> list[dict[str, Any]]:
    """Walk a PF2e pack directory and return sorted, deduplicated structured NPC entries."""
    entries: list[dict[str, Any]] = []
    seen_ids: set[str] = set()

    for json_path in sorted(input_dir.rglob("*.json")):
        if limit is not None and len(entries) >= limit:
            break
        try:
            raw = json.loads(json_path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            continue
        if not isinstance(raw, dict):
            continue
        entry = convert_pf2e_monster(raw)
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
