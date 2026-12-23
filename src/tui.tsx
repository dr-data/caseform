// Interactive TUI for caseform — built with ink (React for CLI).
// Screens: load STEP → analyze → adjust ports/mounts/params → generate → export → preview → AI design.

import React, { useState } from 'react';
import { render, Box, Text, useInput } from 'ink';
import { readStep, buildShell, buildFree } from './core/step-reader.js';
import { plan, standard } from './core/design.js';
import { directSelections } from './core/direct.js';
import { boardFeatures } from './core/assembly.js';
import { buildPreviewPage, writePreview } from './preview.js';
import { askOpenCode, buildPayload, validateReply } from './ai.js';
import { filenameStem } from './core/archive.js';
import JSZip from 'jszip';
import { readFile, writeFile } from 'node:fs/promises';
import type { Model, Part, Profile, Port, Mount } from './core/assembly.d.ts';
import type { Config, Design, Output } from './core/design.d.ts';

/**
 * Main TUI component — orchestrates the full enclosure workflow.
 */
export function CaseformApp(): React.JSX.Element {
  const [state, setState] = useState<{
    step: Model | null;
    board: Part | null;
    profile: Profile | null;
    ports: Port[];
    mounts: Mount[];
    cfg: Config;
    output: Output | null;
    status: string;
    busy: boolean;
  }>({
    step: null,
    board: null,
    profile: null,
    ports: [],
    mounts: [],
    cfg: { ...standard },
    output: null,
    status: 'Ready — load a STEP file to begin',
    busy: false,
  });

  const [filePath, setFilePath] = useState('');

  useInput(async (input: string) => {
    if (input === 'l') await loadStep();
    if (input === 'g') await generate();
    if (input === 'e') await exportZip();
    if (input === 'p') await deployPreview();
    if (input === 'a') await aiDesign();
    if (input === 'q') process.exit();
  });

  async function loadStep(): Promise<void> {
    setState((s) => ({ ...s, busy: true, status: 'Parsing STEP assembly…' }));
    try {
      const bytes = await readFile(filePath || 'board.step');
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
      if (!board || !profile) throw new Error('No horizontal board found in assembly.');
      const selections = directSelections(model, board as Part, profile as Profile);
      setState((s) => ({
        ...s,
        step: model,
        board,
        profile,
        ports: selections.ports,
        mounts: selections.mounts,
        busy: false,
        status: `STEP loaded: ${model.parts.length} parts, ${selections.ports.filter(p => p.enabled).length} ports, ${selections.mounts.filter(m => m.enabled).length} mounts`,
      }));
    } catch (e) {
      setState((s) => ({ ...s, busy: false, status: `Error: ${(e as Error).message}` }));
    }
  }

  async function generate(): Promise<void> {
    if (!state.step || !state.board || !state.profile) {
      setState((s) => ({ ...s, status: 'Load a STEP first' }));
      return;
    }
    setState((s) => ({ ...s, busy: true, status: 'Building tray and lid solids…' }));
    try {
      const design = plan(state.step, state.board, state.profile, state.ports, state.mounts, state.cfg);
      const output = await buildShell(design);
      setState((s) => ({ ...s, output, busy: false, status: `Generated: ${output.meshes.length} solids` }));
    } catch (e) {
      setState((s) => ({ ...s, busy: false, status: `Error: ${(e as Error).message}` }));
    }
  }

  async function exportZip(): Promise<void> {
    if (!state.output) {
      setState((s) => ({ ...s, status: 'No output to export — generate first' }));
      return;
    }
    setState((s) => ({ ...s, busy: true, status: 'Packaging STEP + STL files…' }));
    try {
      const zip = new JSZip();
      zip.file(filenameStem(filePath.replace(/\.(?:step|stp)$/i, '')) + '-enclosure.step', await state.output.step.arrayBuffer());
      for (const [i, part] of state.output.files.entries()) {
        zip.file(String(i + 1).padStart(2, '0') + '-' + filenameStem(part.name) + '.stl', await part.stl.arrayBuffer());
      }
      const buf = await zip.generateAsync({ type: 'uint8array' });
      await writeFile('enclosure.zip', buf);
      setState((s) => ({ ...s, busy: false, status: 'Exported enclosure.zip' }));
    } catch (e) {
      setState((s) => ({ ...s, busy: false, status: `Error: ${(e as Error).message}` }));
    }
  }

  async function deployPreview(): Promise<void> {
    if (!state.output) {
      setState((s) => ({ ...s, status: 'No output to preview — generate first' }));
      return;
    }
    setState((s) => ({ ...s, busy: true, status: 'Building preview page…' }));
    try {
      const html = buildPreviewPage(state.output.meshes, { title: 'PCB Enclosure' });
      await writePreview(html, 'dist/preview');
      setState((s) => ({ ...s, status: 'Preview written to dist/preview/index.html — deploy with: wrangler pages deploy dist/preview' }));
    } catch (e) {
      setState((s) => ({ ...s, busy: false, status: `Error: ${(e as Error).message}` }));
    }
  }

  async function aiDesign(): Promise<void> {
    if (!state.step || !state.board || !state.profile) {
      setState((s) => ({ ...s, status: 'Load a STEP first' }));
      return;
    }
    setState((s) => ({ ...s, busy: true, status: 'Invoking OpenCode for AI design…' }));
    try {
      const payload = buildPayload(state.step, state.board, state.profile, state.ports, state.mounts, state.cfg, 'Design a complete enclosure', []);
      const reply = await askOpenCode(payload);
      const program = validateReply(reply, payload.ids, payload.constraints);
      if (!program) {
        setState((s) => ({ ...s, busy: false, status: `AI reply: ${reply.message}` }));
        return;
      }
      const bytes = await readFile(filePath || 'board.step');
      const output = await buildFree(program, bytes);
      setState((s) => ({ ...s, output, busy: false, status: `AI design generated: ${output.meshes.length} parts` }));
    } catch (e) {
      setState((s) => ({ ...s, busy: false, status: `Error: ${(e as Error).message}` }));
    }
  }

  return (
    <Box flexDirection="column" padding={1}>
      <Text bold>Caseform — PCB Enclosure Generator</Text>
      <Text>{state.status}</Text>
      <Box marginTop={1}>
        <Text>Keys: [l] load STEP · [g] generate · [e] export ZIP · [p] preview · [a] AI design · [q] quit</Text>
      </Box>
      {state.output && (
        <Box marginTop={1}>
          <Text>Output: {state.output.meshes.length} solids</Text>
        </Box>
      )}
    </Box>
  );
}