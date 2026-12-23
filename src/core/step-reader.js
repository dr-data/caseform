// STEP assembly reader — Node.js adaptation of worker.js read/build logic.
// Uses occt-import-js for fast parsing, falls back to replicad builder for complex assemblies.
import loadReader from 'occt-import-js';
import { unpack } from './assembly.js';
import { importSTEP } from 'replicad';
import { extractMeta, readStepWithBuilder } from './step-fallback.js';
import { kernel } from './kernel.js';
import { buildShell as buildShellCore } from './solid.js';
import { buildFreeCAD } from './free-cad.js';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let reader, builder;

async function readWasm(name) {
  const path = require.resolve(name);
  return await readFile(path);
}

export async function readStep(sourceBytes) {
  reader ??= await loadReader({ wasmBinary: await readWasm('occt-import-js/dist/occt-import-js.wasm') });
  let imported = null;
  try {
    imported = reader.ReadStepFile(new Uint8Array(sourceBytes), {
      linearUnit: 'millimeter',
      linearDeflectionType: 'absolute_value',
      linearDeflection: 0.035,
      angularDeflection: 0.22,
    });
  } catch {
    imported = null;
  }
  const hasEmptyMesh =
    !imported?.success ||
    !imported.meshes?.length ||
    imported.meshes.some(
      (m) => !m?.attributes?.position?.array?.length || !m?.index?.array?.length,
    );
  if (hasEmptyMesh) {
    builder ??= await kernel(await readWasm('replicad-opencascadejs/dist/replicad_single.wasm'));
    const meta = extractMeta(imported);
    const loaded = await readStepWithBuilder(
      new Uint8Array(sourceBytes),
      builder,
      meta,
      (label, done, total) => {
        console.log(`${label} (${done}/${total})`);
      },
    );
    return loaded.model;
  }
  return unpack(imported);
}

export async function buildShell(design) {
  builder ??= await kernel(await readWasm('replicad-opencascadejs/dist/replicad_single.wasm'));
  return buildShellCore(design, builder);
}

export async function buildFree(program, sourceBytes) {
  builder ??= await kernel(await readWasm('replicad-opencascadejs/dist/replicad_single.wasm'));
  const assembly = await importSTEP(new Blob([sourceBytes]));
  let lastUpdate = 0;
  const result = await buildFreeCAD(program, builder, assembly, (label, done, total) => {
    const now = performance.now();
    if (done > 0 && done < total && now - lastUpdate < 80) return;
    lastUpdate = now;
    console.log(`${label} (${done}/${total})`);
  });
  assembly.delete();
  return result;
}