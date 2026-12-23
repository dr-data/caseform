// Type declarations for archive.js
export function filenameStem(name: string): string;
export function designArchive(output: Output, stem: string): Promise<Blob>;