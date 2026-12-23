// Type declarations for step-fallback.js
export function extractMeta(imported: any): { names: string[]; colors: (number[] | null)[] } | null;
export function readStepWithBuilder(sourceBytes: Uint8Array, oc: any, meta: any, onProgress?: (label: string, done: number, total: number) => void): Promise<{ model: Model; assembly: any }>;