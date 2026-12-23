// Type declarations for design.js
export interface Config {
  wall: number;
  gap: number;
  under: number;
  over: number;
  fit: number;
  cornerRadius: number;
  edgeRadius: number;
  closure: string;
  trayColor: string;
  lidColor: string;
  lidThickness?: number;
  floorThickness?: number;
  autoJoint?: { id?: string; width?: number; engagement?: number; length?: number; rootRadius?: number; thickness?: number; stations?: number[] };
}
export interface Design {
  inner: [number, number, number][];
  outer: [number, number, number][];
  wall: number;
  fit: number;
  rim: number;
  depth: number;
  cornerRadius: number;
  edgeRadius: number;
  trayColor: string;
  lidColor: string;
  ports: Port[];
  screws: Mount[];
  boardZ: number;
  pads: { face: string; foot: [number, number, number][]; fence: [number, number, number][]; keeper: [number, number, number][] }[];
  warnings: string[];
  closure: { kind: string; label?: string; sites?: any[]; lugs?: any[]; pass?: number; pilot?: number; radius?: number; depth?: number; size?: string; envelope?: [number, number, number][]; z?: number; length?: number; width?: number; back?: number; front?: number; peak?: number; engagement?: number; rootRadius?: number; z0?: number; head?: number; headDepth?: number };
  strength: { gussets: any[]; rails: any[]; rootCount: number };
  choices?: any[];
}
export interface Output {
  meshes: { xyz: Float32Array; indices: Uint32Array; color: string; name: string; bounds: [number, number, number][] }[];
  step: Blob;
  files: { name: string; stl: Blob; printFace?: string }[];
  envelope?: [number, number, number][];
  warnings?: string[];
  overlaps?: { xyz: Float32Array; indices: Uint32Array }[];
}

export const standard: Config;
export const fasteners: Record<string, { pass: number; pilot: number; radius: number; depth: number }>;
export const configLimits: Record<string, [number, number]>;
export function overlaps(a: [number, number, number][], b: [number, number, number][]): boolean;
export function screwFor(hole: { x: number; y: number; d: number; id: string }): Mount;
export function plan(model: Model, board: Part, profile: Profile, ports: Port[], mounts: Mount[], cfg: Config): Design;