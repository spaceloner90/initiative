# Initiative Tracker — Backlog

Tracked follow-up improvements and feature ideas to tackle iteratively.

## High Priority — UI & Ergonomics

- **Reorganize UI & Action Buttons**:
  - Separate global encounter controls (`Roll Initiatives!`, `Next Turn`, `Last Turn`, `Hide HP`, `Clear All Data`), shelf-card contextual actions (`Remove`, `Copy`, `Add Status`, `Clear Statuses`, `Notes`, `Save to Library`), and compendium/reference actions so actions live visually closer to the context they affect instead of a single flat toolbar below the shelf.
  - Consider a cleaner top/bottom command bar and an inline selection bar or inspector header that clearly shows what is currently focused (e.g., *"2 Shelf cards selected"* vs. *"1 Reference entry selected"*).
  - Add a keyboard shortcuts cheat-sheet (`?`) popover.
- **Named Roll Labels in Combat Log**:
  - Pass skill/save/attack/spell names (e.g., `"Goblin 1 — Stealth (1d20+6)"`) into `executeRollExpression` so the combat log shows *what* was rolled, not just the raw dice formula.
- **Polish Compendium Drawer**:
  - Clean up tab strip overflow styling when many packs are present (or switch to a compact source picker).
  - Deduplicate or visually indicate when an entry in `All Sources` already exists in `My Library`.
  - Add `×N` batch spawn control (e.g., spawn 4 Goblins at once).

## Future Features

- **Same-Device Player View (`BroadcastChannel`)**:
  - Second browser tab/window (`#/player`) synced in real time with a sanitized projection (turn order, portraits, statuses, damage-taken/bloodied state, hiding stat blocks and secret monsters).
- **Encounter Save Slots & Undo/Redo**:
  - Save/load prepared encounters and step backward on accidental HP edits, deletions, or turn skips.
- **Turn-Aware Status Effects**:
  - Round-duration countdowns and PF2e valued conditions (e.g., *Frightened 2* auto-decrementing on turn end).
- **Additional Compendium Packs**:
  - Optional extra PF2e bestiaries from `pf2e-packs/` (Bestiary 1–3, NPC Core, Dark Archive, Rage of Elements, Adventure Paths) as lazy-loaded reference tabs.
- **Ecosystem Importers**:
  - File upload/download (`.json` / `.zip` with images) and client-side drop-in importers for Foundry VTT Actor JSON, Open5e JSON, and Markdown/YAML stat blocks.
