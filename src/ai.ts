// AI design via OpenCode — replaces the OpenRouter vision API path.
// Spawns `opencode run` with geometry data + design instructions.
// Returns JSON CAD program validated by checkReply.

import { stepFacts, manualConstraints, checkReply, instructions } from './core/free-design.js';
import { spawn } from 'node:child_process';
import type { Model, Part, Profile, Port, Mount } from './core/assembly.d.ts';
import type { Config, Design } from './core/design.d.ts';

/**
 * Build the geometry payload for the AI design prompt.
 */
export function buildPayload(
  model: Model,
  board: Part,
  profile: Profile,
  ports: Port[],
  mounts: Mount[],
  cfg: Config,
  request: string,
  history: { role: string; content: string }[],
): {
  request: string;
  step: ReturnType<typeof stepFacts>;
  constraints: ReturnType<typeof manualConstraints>;
  selected: null;
  previous: null;
  history: typeof history;
  ids: string[];
} {
  const facts = stepFacts(model, board, profile);
  const constraints = manualConstraints({ ports, mounts, cfg, manualParams: [] });
  const ids = new Set([...ports, ...mounts].map((p) => p.id));
  return {
    request,
    step: facts,
    constraints,
    selected: null,
    previous: null,
    history: history ?? [],
    ids: [...ids],
  };
}

/**
 * Invoke OpenCode with the design prompt. Returns parsed JSON reply.
 */
export async function askOpenCode(
  payload: ReturnType<typeof buildPayload>,
  options: { model?: string; agent?: string; dir?: string } = {},
): Promise<{ message?: string; parts?: any[]; tray?: any; lid?: any }> {
  const { model, agent, dir } = options;
  const args = ['run', '--auto', '--format', 'json'];
  if (model) args.push('--model', model);
  if (agent) args.push('--agent', agent);
  if (dir) args.push('--dir', dir);

  const prompt = [
    instructions,
    '---',
    'Geometry data (JSON):',
    JSON.stringify(payload.step),
    '---',
    'Constraints (JSON):',
    JSON.stringify(payload.constraints),
    '---',
    'User request:',
    payload.request,
    '---',
    'Dialogue history (JSON):',
    JSON.stringify(payload.history),
    '---',
    'Valid part/hole IDs:',
    JSON.stringify(payload.ids),
    '---',
    'Respond with JSON only. For design: {"message":"...","parts":[{"name","color","ops"}]}.',
  ].join('\n');

  return new Promise((resolve, reject) => {
    const child = spawn('opencode', args, { stdio: 'pipe', cwd: dir });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`OpenCode exited with code ${code}: ${stderr.slice(0, 500)}`));
      else resolve(parseReply(stdout));
    });
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

/**
 * Parse the OpenCode JSON-format response into a design reply.
 */
function parseReply(output: string): { message?: string; parts?: any[]; tray?: any; lid?: any } {
  try {
    const events = JSON.parse(output);
    const texts: string[] = [];
    for (const e of Array.isArray(events) ? events : [events]) {
      if (e?.type === 'text' || e?.role === 'assistant') texts.push(e.text ?? e.content ?? '');
    }
    const combined = texts.join('');
    return JSON.parse(combined.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''));
  } catch {
    const match = output.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('OpenCode did not return a valid JSON design.');
  }
}

/**
 * Validate the reply against constraints and IDs.
 */
export function validateReply(
  reply: { message?: string; parts?: any[]; tray?: any; lid?: any },
  ids: string[],
  constraints: ReturnType<typeof manualConstraints>,
): { parts: { name: string; color: string; ops: any[]; printFace: string }[] } | null {
  return checkReply(reply, new Set(ids), constraints);
}