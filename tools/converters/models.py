"""Shared data cleaning and parsing utilities for compendium converters."""

from __future__ import annotations

import html
import re
from fractions import Fraction
from typing import Any


def slugify(text: str) -> str:
    """Create a URL-safe stable slug from a monster name."""
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug or "unnamed"


def parse_challenge(value: Any) -> dict[str, Any]:
    """Safely parse CR/Level strings (including fractions like '1/4' or negatives like '-1')."""
    raw = str(value).strip() if value is not None else "0"
    if raw.upper().startswith("CR"):
        raw = raw[2:].strip()
    if not raw:
        return {"label": "0", "numeric": 0.0}

    try:
        numeric = float(Fraction(raw))
        return {"label": raw, "numeric": numeric}
    except (ValueError, ZeroDivisionError):
        return {"label": raw, "numeric": 0.0}


def clean_html_to_text(raw_html: str) -> str:
    """Strip HTML tags and normalize Foundry PF2e inline markup to clean readable text."""
    if not raw_html:
        return ""

    text = raw_html

    # Clean Foundry VTT PF2e inline tags
    text = re.sub(r"@UUID\[[^\]]+\]\{([^}]+)\}", r"\1", text)
    text = re.sub(r"@UUID\[(?:[^\]]*[/\.])?([^\].]+?)\]", r"\1", text)
    text = re.sub(
        r"@Check\[([^\]]+)\](?:\{([^}]+)\})?",
        lambda m: m.group(2)
        if m.group(2)
        else _format_pf2e_check(m.group(1)),
        text,
    )
    # @Damage can contain nested brackets like @Damage[(3d12+7)[bludgeoning]|options:area-damage]
    text = re.sub(
        r"@Damage\[((?:[^\[\]]+|\[[^\]]*\])+)\](?:\{([^}]+)\})?",
        lambda m: m.group(2)
        if m.group(2)
        else _format_pf2e_damage(m.group(1)),
        text,
    )
    text = re.sub(
        r"@Template\[([^\]]+)\](?:\{([^}]+)\})?",
        lambda m: m.group(2)
        if m.group(2)
        else _format_pf2e_template(m.group(1)),
        text,
    )
    text = re.sub(r"@Localize\[[^\]]+\]", "", text)
    # Inline Foundry rolls like [[/gmr 1d4 #Recharge]]{1d4 rounds} or [[/r 2d6]]
    text = re.sub(r"\[\[/(?:gm|b)?r\s+[^\]]+\]\]\{([^}]+)\}", r"\1", text)
    text = re.sub(r"\[\[/(?:gm|b)?r\s+([^\]]+)\]\]", r"(\1)", text)

    # Convert block-level HTML tags and <br> into newlines before stripping tags
    text = text.replace("\\n", "\n")
    text = re.sub(r"<br\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"</(?:p|div|li|tr|h[1-6])>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<hr\s*/?>", "\n", text, flags=re.IGNORECASE)
    text = re.sub(r"<[^>]+>", "", text)

    text = html.unescape(text)
    # Normalize whitespace while keeping intentional paragraph breaks
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned.strip()


def _format_pf2e_check(inner: str) -> str:
    tokens = [t.strip() for t in inner.split("|") if t.strip()]
    kv: dict[str, str] = {}
    flags: list[str] = []
    for tok in tokens:
        if ":" in tok:
            k, v = tok.split(":", 1)
            kv[k.strip()] = v.strip()
        else:
            flags.append(tok)

    check_type = kv.get("type") or (flags[0] if flags else "")
    check_type = check_type.replace("-", " ").title()
    dc = kv.get("dc")
    is_basic = "basic" in flags or kv.get("basic") == "true"
    basic_prefix = "basic " if is_basic else ""

    if dc and check_type:
        return f"DC {dc} {basic_prefix}{check_type} save"
    if check_type:
        return f"{check_type} check"
    return inner.replace("|", " ").strip()


def _format_pf2e_damage(inner: str) -> str:
    # Strip trailing Foundry options like "|options:area-damage"
    formula_part = inner.split("|", 1)[0]
    cleaned = formula_part.replace("[", " ").replace("]", "").replace(",", " and ")
    return re.sub(r"\s+", " ", cleaned).strip() + " damage"


def _format_pf2e_template(inner: str) -> str:
    parts = dict(p.split(":", 1) for p in inner.split("|") if ":" in p)
    t_type = parts.get("type", "area")
    dist = parts.get("distance", "")
    return f"{dist}-foot {t_type}".strip() if dist else t_type
