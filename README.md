# Caseform CLI/TUI

A Node.js CLI and interactive TUI for PCB enclosure generation, converted from the [EasyEDA `eext-pcb-enclosure-generator`](https://github.com/easyeda/eext-pcb-enclosure-generator) browser extension.

## Features

- **STEP assembly analysis** — reads PCB STEP files, identifies the board, extracts mounting holes and component port candidates
- **Enclosure planning** — computes inner/outer bounds, wall thickness, closure type (snap/bottom/ears/rim), reinforcement gussets and rails
- **Solid modeling** — builds tray + lid solids via Replicad/Open CASCADE
- **Export** — STEP assembly + STL per part, packaged as ZIP
- **3D preview** — generates a standalone HTML page with Three.js, deployable to Cloudflare Pages
- **AI design via OpenCode** — spawns OpenCode to generate free-form CAD programs from geometry data

## Usage

### Interactive TUI (default)
```bash
npm start
```
Keys: `[l]` load STEP · `[g]` generate · `[e]` export ZIP · `[p]` preview · `[a]` AI design · `[q]` quit

### CLI mode
```bash
npx tsx src/cli.tsx --step board.step
```
Loads STEP, generates enclosure, exports ZIP, writes preview page.

### AI mode
```bash
npx tsx src/cli.tsx --ai --step board.step
```
Invokes OpenCode to design a free-form enclosure from the STEP geometry.

### Cloudflare Pages deployment
```bash
npx tsx src/cli.tsx --step board.step
wrangler pages deploy dist/preview --project <name>
```

## Project structure

```
caseform/
├── package.json
├── tsconfig.json
├── src/
│   ├── cli.tsx          — main CLI/TUI entry
│   ├── tui.tsx          — interactive TUI (ink)
│   ├── ai.ts           — OpenCode AI integration
│   ├── preview.ts      — preview page generator + Cloudflare deploy
│   ├── types.d.ts      — (removed, per-module .d.ts instead)
│   └── core/           — browser-agnostic modules copied from the repo
│       ├── assembly.js / .d.ts
│       ├── design.js / .d.ts
│       ├── direct.js / .d.ts
│       ├── solid.js / .d.ts
│       ├── export-solids.js / .d.ts
│       ├── kernel.js / .d.ts
│       ├── free-cad.js / .d.ts
│       ├── free-design.js / .d.ts
│       ├── hidden-joints.js / .d.ts
│       ├── reinforcement.js / .d.ts
│       ├── opening.js / .d.ts
│       ├── archive.js / .d.ts
│       ├── step-fallback.js / .d.ts
│       ├── vision.js / .d.ts
│       ├── model-limits.js / .d.ts
│       └── step-reader.js / .d.ts  — Node adaptation of worker.js
```

## Dependencies

- `occt-import-js` — STEP file parsing (WASM)
- `replicad` + `replicad-opencascadejs` — solid modeling (Open CASCADE WASM)
- `three` — 3D preview rendering
- `jszip` — ZIP packaging
- `ink` + `react` — interactive TUI
- `wrangler` — Cloudflare Pages deployment
- `tsx` — TypeScript execution

## AI design path

The repo's original AI path used an OpenRouter vision model API (`vision.js`). This project replaces it with **OpenCode**:

1. `buildPayload()` — assembles geometry data (stepFacts + constraints + instructions)
2. `askOpenCode()` — spawns `opencode run` with the prompt
3. `validateReply()` — validates the JSON CAD program via `checkReply`
4. `buildFree()` — builds the solids from the validated program

OpenCode receives the STEP geometry, constraints, and design instructions, then returns a JSON CAD program that the CLI builds into solids.