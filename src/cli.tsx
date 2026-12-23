// Main CLI entry — launches the TUI or runs in CLI/AI mode.
// Usage:
//   caseform                    — interactive TUI (default)
//   caseform --step board.step — CLI mode: load, analyze, generate, export
//   caseform --ai --step board.step — AI design via OpenCode

import { CaseformApp } from './tui.tsx';
import { render } from 'ink';
import { readStep, buildShell, buildFree } from './core/step-reader.js';
import { plan, standard } from './core/design.js';
import { directSelections } from './core/direct.js';
import { boardFeatures } from './core/assembly.js';
import { buildPreviewPage, writePreview } from './preview.js';
import { askOpenCode, buildPayload, validateReply } from './ai.js';
import { filenameStem } from './core/archive.js';
import JSZip from 'jszip';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import type { Model, Part, Profile } from './core/assembly.d.ts';
import type { Config } from './core/design.d.ts';

/**
 * CLI mode — non-interactive: load STEP, generate, export, preview.
 */
async function cliMode(stepPath: string): Promise<void> {
  const bytes = await readFile(stepPath);
  const model = await readStep(bytes);
  let board: Part | null = null;
  let profile: Profile | null = null;
  const candidates: Part[] = [
    model.parts.find((p: Part) => p.id === model.boardId),
    ...model.parts.filter((p: Part) => p.id !== model.boardId),
  ].filter((p: Part | undefined) => p !== undefined);
  for (const p of candidates) {
    try {
      profile = boardFeatures(p);
      board = p;
      break;
    } catch {}
  }
  if (!board || !profile) throw new Error('No horizontal board found.');
  const selections = directSelections(model, board as Part, profile as Profile);
  const design = plan(model, board, profile, selections.ports, selections.mounts, { ...standard });
  const output = await buildShell(design);

  // Export
  const zip = new JSZip();
  zip.file(filenameStem(stepPath.replace(/\.(?:step|stp)$/i, '')) + '-enclosure.step', await output.step.arrayBuffer());
  for (const [i, part] of output.files.entries()) {
    zip.file(String(i + 1).padStart(2, '0') + '-' + filenameStem(part.name) + '.stl', await part.stl.arrayBuffer());
  }
  await writeFile('enclosure.zip', await zip.generateAsync({ type: 'uint8array' }));

  // Preview
  const html = buildPreviewPage(output.meshes, { title: 'PCB Enclosure' });
  await writePreview(html, 'dist/preview');

  console.log(`Generated ${output.meshes.length} solids. Exported enclosure.zip. Preview at dist/preview/index.html.`);
}

/**
 * AI mode — invoke OpenCode for free-form design.
 */
async function aiMode(stepPath: string): Promise<void> {
  const bytes = await readFile(stepPath);
  const model = await readStep(bytes);
  let board: Part | null = null;
  let profile: Profile | null = null;
  const candidates: Part[] = [
    model.parts.find((p: Part) => p.id === model.boardId),
    ...model.parts.filter((p: Part) => p.id !== model.boardId),
  ].filter((p: Part | undefined) => p !== undefined);
  for (const p of candidates) {
    try {
      profile = boardFeatures(p);
      board = p;
      break;
    } catch {}
  }
  if (!board || !profile) throw new Error('No horizontal board found.');
  const selections = directSelections(model, board as Part, profile as Profile);
  const payload = buildPayload(model, board, profile, selections.ports, selections.mounts, { ...standard }, 'Design a complete enclosure', []);
  const reply = await askOpenCode(payload);
  const program = validateReply(reply, payload.ids, payload.constraints);
  if (!program) {
    console.log(`AI reply: ${reply.message}`);
    return;
  }
  const output = await buildFree(program, bytes);
  console.log(`AI design: ${output.meshes.length} parts generated.`);
}

/**
 * Main entry — parse args and dispatch.
 */
async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      tui: { type: 'boolean', short: 't' },
      step: { type: 'string', short: 's' },
      ai: { type: 'boolean', short: 'a' },
      model: { type: 'string' },
      agent: { type: 'string' },
    },
    allowPositionals: true,
  });

  if (values.tui || (!values.step && !values.ai)) {
    render(<CaseformApp />);
    return;
  }
  if (values.ai && values.step) {
    await aiMode(values.step);
    return;
  }
  if (values.step) {
    await cliMode(values.step);
    return;
  }
  render(<CaseformApp />);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});