// Type declarations for assembly.js
export interface Bounds {
  0: [number, number, number];
  1: [number, number, number];
}
export interface Part {
  id: string;
  name: string;
  bounds: [number, number, number][];
  xyz: Float32Array;
  indices: Uint32Array;
  color: number[] | null;
}
export interface Model {
  parts: Part[];
  bounds: [number, number, number][];
  boardId: string;
}
export interface Profile {
  upper: [number, number][][];
  lower: [number, number][][];
  holes: { id: string; x: number; y: number; d: number }[];
}
export interface Port {
  id: string;
  label: string;
  side: string;
  kind: 'circle' | 'rect';
  u: number;
  v: number;
  w: number;
  h: number;
  radius?: number;
  enabled: boolean;
  localReason?: string;
  manual?: boolean;
  userFields?: string[];
}
export interface Mount {
  id: string;
  x: number;
  y: number;
  d: number;
  pilot: number;
  post: number;
  enabled: boolean;
  localReason?: string;
  manual?: boolean;
  userFields?: string[];
}

export function round(n: number): number;
export function center(b: [number, number, number][]): [number, number, number];
export function span(b: [number, number, number][]): [number, number, number];
export function combineBounds(boxes: [number, number, number][][]): [number, number, number][];
export function assembleParts(rawParts: Part[]): { parts: Part[]; bounds: [number, number, number][]; boardId: string };
export function unpack(data: any): Model;
export function contains(loops: [number, number][][], x: number, y: number): boolean;
export function boardFeatures(board: Part): Profile;
export function portFor(part: Part, board: Part, side?: string): Port;