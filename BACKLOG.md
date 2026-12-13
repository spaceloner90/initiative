# Initiative Tracker — Backlog

Tracked follow-up improvements and feature ideas to tackle iteratively.

## Completed

- [x] **Reorganize UI & Action Buttons (Mobile-First + Dockable Inspector)**:
  - Replaced the flat bottom toolbar and blocking `NotesModal` with `TopHeader`, floating contextual `SelectionActionBar` (mutually exclusive zone actions for Shelf / My Library / Reference), non-blocking dockable `DetailsInspector` (double-click to open everywhere, live single-click sync, Follow Active Turn, touch-friendly Appearance controls), `ShortcutsModal` (`?`), compact mobile card rows with `⋮⋮` drag handles, `MobileBottomNav`, and a decoupled swappable theme & widget layer (`src/theme/`).
- [x] **Named Roll Labels in Combat Log**:
  - Skill, save, ability, attack, strike, action, and spell rolls pass descriptive labels (e.g., `"Goblin 1 — Stealth (1d20+6)"`) into `executeRollExpression`.

## High Priority — UI & Ergonomics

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
