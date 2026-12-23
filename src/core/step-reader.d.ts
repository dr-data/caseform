// Type declarations for step-reader.js (Node adaptation)
export function readStep(sourceBytes: Uint8Array): Promise<Model>;
export function buildShell(design: Design): Promise<Output>;
export function buildFree(program: any, sourceBytes: Uint8Array): Promise<Output>;