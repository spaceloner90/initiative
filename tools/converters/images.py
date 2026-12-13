"""Best-effort build-time monster portrait URL resolver with local caching.

Sources:
- D&D 5e SRD: 5e-bits/5e-database -> https://www.dnd5eapi.co/api/images/monsters/<slug>.png
- PF2e: PathfinderWiki MediaWiki batch API (400px WebP thumbnails) with fallback to 5e map for shared classic monsters.
"""

from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

USER_AGENT = "initiative-tracker/2.0 (personal TTRPG tool)"
DND5E_DB_URL = (
    "https://raw.githubusercontent.com/5e-bits/5e-database/main/src/2014/en/5e-SRD-Monsters.json"
)
DND5E_IMG_HOST = "https://www.dnd5eapi.co"
PFWIKI_API = "https://pathfinderwiki.com/w/api.php"

# Skip non-creature icons/banners if a wiki page returns a generic site graphic
EXCLUDED_IMAGE_SUBSTRINGS = (
    "icon",
    "logo",
    "symbol",
    "map",
    "flag",
    "placeholder",
    "cover",
    "paizo",
)


def _normalize_key(name: str) -> str:
    return re.sub(r"\s+", " ", name.strip().lower())


def _candidate_wiki_titles(name: str) -> list[str]:
    """Generate ordered lookup titles from most specific to creature family."""
    clean = name.strip()
    candidates: list[str] = []

    def add(title: str) -> None:
        t = re.sub(r"\s+", " ", title).strip(" ,;-")
        if t and t not in candidates:
            candidates.append(t)

    # 1. Exact name
    add(clean)

    # 2. Strip parenthetical qualifiers, e.g. "Adamantine Dragon (Adult, Spellcaster)" -> "Adamantine Dragon"
    no_parens = re.sub(r"\s*\([^)]*\)", "", clean).strip()
    add(no_parens)

    # 3. Strip common PF2e role/age adjectives to find the creature family page
    # e.g. "Goblin Warrior" -> "Goblin", "Orc Brute" -> "Orc", "Skeletal Guard" -> "Skeleton"
    words = no_parens.split()
    if len(words) >= 2:
        # Try last 2 words and first word (e.g. "Goblin Commando" -> "Goblin", "Adult Red Dragon" -> "Red Dragon")
        add(" ".join(words[-2:]))
        add(words[0])
        if words[0].lower() == "skeletal":
            add("Skeleton")
        add(words[-1])

    return candidates


def fetch_dnd5e_image_map() -> dict[str, str]:
    """Fetch D&D 5e SRD monster image URLs in a single GitHub raw JSON request."""
    req = urllib.request.Request(DND5E_DB_URL, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=25) as resp:
        records: list[dict[str, Any]] = json.loads(resp.read().decode("utf-8"))

    img_map: dict[str, str] = {}
    for rec in records:
        image_path = rec.get("image")
        name = rec.get("name")
        if not image_path or not name:
            continue
        full_url = f"{DND5E_IMG_HOST}{image_path}"
        norm = _normalize_key(name)
        img_map[norm] = full_url
        # Also index prefix before comma (e.g. "Vampire, Vampire Form" -> "vampire")
        if "," in norm:
            prefix = norm.split(",", 1)[0].strip()
            img_map.setdefault(prefix, full_url)
    return img_map


def _is_usable_wiki_image(url: str) -> bool:
    lower = url.lower()
    if lower.endswith(".svg") or lower.endswith(".svg.png"):
        return False
    return not any(bad in lower for bad in EXCLUDED_IMAGE_SUBSTRINGS)


def fetch_pfwiki_image_map(names: list[str]) -> dict[str, str]:
    """Batch-query PathfinderWiki MediaWiki API (50 titles/req) for 400px thumbnails."""
    all_titles: set[str] = set()
    name_to_candidates: dict[str, list[str]] = {}
    for name in names:
        cands = _candidate_wiki_titles(name)
        name_to_candidates[name] = cands
        all_titles.update(cands)

    title_to_image: dict[str, str] = {}
    sorted_titles = sorted(all_titles)
    batch_size = 50

    for i in range(0, len(sorted_titles), batch_size):
        batch = sorted_titles[i : i + batch_size]
        params = urllib.parse.urlencode({
            "action": "query",
            "format": "json",
            "redirects": "1",
            "prop": "pageimages",
            "piprop": "thumbnail",
            "pithumbsize": "400",
            "titles": "|".join(batch),
        })
        url = f"{PFWIKI_API}?{params}"
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))
        except Exception:
            continue

        query = data.get("query") or {}
        # Map normalized/redirected titles back to original requested titles
        normalized = {n["from"]: n["to"] for n in (query.get("normalized") or [])}
        redirects = {r["from"]: r["to"] for r in (query.get("redirects") or [])}

        page_img_by_title: dict[str, str] = {}
        for page in (query.get("pages") or {}).values():
            thumb = (page.get("thumbnail") or {}).get("source")
            title = page.get("title")
            if title and thumb and _is_usable_wiki_image(thumb):
                page_img_by_title[title] = thumb

        for orig in batch:
            step1 = normalized.get(orig, orig)
            final = redirects.get(step1, step1)
            if final in page_img_by_title:
                title_to_image[_normalize_key(orig)] = page_img_by_title[final]

    resolved: dict[str, str] = {}
    for name, cands in name_to_candidates.items():
        for cand in cands:
            hit = title_to_image.get(_normalize_key(cand))
            if hit:
                resolved[_normalize_key(name)] = hit
                break
    return resolved


def load_or_fetch_image_cache(
    cache_path: Path,
    pf2e_names: list[str],
    refresh: bool = False,
) -> dict[str, dict[str, str]]:
    """Load cached image maps from disk, or fetch and save them."""
    cache: dict[str, dict[str, str]] = {"dnd5e": {}, "pf2e": {}}
    if cache_path.exists() and not refresh:
        try:
            loaded = json.loads(cache_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                cache["dnd5e"] = dict(loaded.get("dnd5e") or {})
                cache["pf2e"] = dict(loaded.get("pf2e") or {})
        except (OSError, json.JSONDecodeError):
            pass

    updated = False
    if not cache["dnd5e"] or refresh:
        try:
            cache["dnd5e"] = fetch_dnd5e_image_map()
            updated = True
            print(f"Fetched {len(cache['dnd5e'])} D&D 5e SRD image URLs.")
        except Exception as err:
            print(f"Warning: could not fetch D&D 5e image map: {err}")

    missing_pf2e = [n for n in pf2e_names if _normalize_key(n) not in cache["pf2e"]]
    if (missing_pf2e and pf2e_names) or (refresh and pf2e_names):
        try:
            fetched = fetch_pfwiki_image_map(pf2e_names if refresh else missing_pf2e)
            cache["pf2e"].update(fetched)
            updated = True
            print(f"Fetched {len(fetched)} PF2e image URLs from PathfinderWiki.")
        except Exception as err:
            print(f"Warning: could not fetch PF2e image map: {err}")

    if updated:
        cache_path.parent.mkdir(parents=True, exist_ok=True)
        cache_path.write_text(
            json.dumps(cache, ensure_ascii=False, indent=2, sort_keys=True),
            encoding="utf-8",
        )
    return cache


def apply_images(
    entries: list[dict[str, Any]],
    primary_map: dict[str, str],
    fallback_map: dict[str, str] | None = None,
) -> int:
    """Attach imageUrl in-place to matching entries. Returns count enriched."""
    matched = 0
    for entry in entries:
        if entry.get("imageUrl"):
            matched += 1
            continue
        key = _normalize_key(entry.get("name", ""))
        url = primary_map.get(key)
        if not url and fallback_map:
            url = fallback_map.get(key)
            if not url:
                base = re.sub(r"\s*\([^)]*\)", "", key).strip()
                url = fallback_map.get(base)
        if url:
            entry["imageUrl"] = url
            matched += 1
    return matched
