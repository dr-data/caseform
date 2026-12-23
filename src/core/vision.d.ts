// Type declarations for vision.js
export const defaultModel: string;
export const defaultBase: string;
export function apiUrl(base: string, protocol: string): string;
export function requestJson(cfg: any, instructions: string, data: any, images: string[], signal: AbortSignal | undefined, transport?: (url: string, opts: any) => Promise<any>): Promise<any>;