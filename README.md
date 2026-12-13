# Initiative Tracker

A local-first tabletop RPG Combat & Initiative Tracker for **D&D 5e** and **Pathfinder 2e (PF2e)**, built with **React + TypeScript + Tailwind CSS (Vite)** and deployed statically to GitHub Pages.

**Live App:** https://spaceloner90.github.io/initiative/

## Features

- **Initiative Shelf & Turn Tracking**: Drag-and-drop card reordering (`@dnd-kit`), draggable Turn Marker with editable round counter, `Roll Initiatives!` with automatic sorting and tie-breaking, and animated turn cycling.
- **Inline Combatant Editing**: Click Name, HP, Max HP, Initiative, or Bonus to edit directly — HP and Initiative fields safely evaluate arithmetic expressions (e.g. `18 - 5`).
- **Hide HP Mode**: Toggles combatant HP displays to cumulative damage taken (useful when screen-sharing).
- **Virtualized Compendium Drawer**: Load structured **D&D 5e SRD** (325 monsters) and **PF2e Monster Core** (492 creatures) packs with instant search and fractional/negative CR/Level filtering (`1/4`, `-1`, `10`).
- **Structured Interactive Stat Blocks**: Native React renderers for D&D 5e and PF2e stat blocks (plus freeform GM notes) with clickable attack, save, skill, and damage rolls.
- **Combat Log & 3D Dice Roller**: Slide-up log with `/roll` commands (supporting `kh`/`kl` advantage/disadvantage), bidirectional command history (`↑`/`↓`), and a lazy-loaded Three.js 3D d20 roller.
- **Offline Persistence & Portable JSON**: Stores encounters, compendiums, and uploaded portrait blobs in IndexedDB (`idb`) with Zod-validated JSON import/export.

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `Space` | Next Turn |
| `Backspace` | Last Turn |
| `A` | Add Blank Character (or add selected Compendium entry to Shelf) |
| `C` | Copy Selected Character(s) |
| `S` | Toggle Status Modal (`0`–`9` toggles statuses) |
| `X` | Clear Statuses on Selected |
| `N` | Open / Close Notes & Stat Block Modal |
| `R` | Roll 3D d20 |
| `Delete` | Remove Selected |
| `+` / `-` | Zoom In / Out |
| `Escape` | Close Modal / Clear Selection |

## Development

```bash
npm install
npm run dev       # Local dev server (http://localhost:5173/initiative/)
npm test          # Run Vitest unit & UI feature tests
npm run build     # Typecheck (tsc -b) + production bundle -> dist/
npm run preview   # Preview production build locally
```

## Rebuilding Compendium Packs

The unified Python converter CLI transforms raw D&D 5e SRD JSON (`tools/data/dnd_5e_base.json`) and Foundry VTT PF2e packs (`pf2e-packs/`, gitignored) into compact structured packs under `public/compendiums/`:

```bash
python -m tools.converters.cli
python -m unittest discover -s tools/converters/tests -v
```
