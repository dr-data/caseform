// Type declarations for model-limits.js
export function limitsUrl(base: string, model: string): string | undefined;
export function modelLimits(cfg: any, transport?: (url: string, opts: any) => Promise<any>): Promise<{ context?: number; output?: number }>;
export function fitRequest(instructions: string, data: any, images: string[], limits: { context?: number; output?: number }, manual: string | number | undefined): { text: string; estimated: number; context?: number; output?: number; omitted: number };