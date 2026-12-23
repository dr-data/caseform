// Preview page generator + Cloudflare Pages deployment.
// Takes generated mesh data, builds a standalone HTML page with Three.js,
// and deploys via wrangler to Cloudflare Pages.

import { writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import type { Output } from './core/design.d.ts';

const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.min.js';
const ORBIT_CDN = 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/js/controls/OrbitControls.js';

/**
 * Build a standalone 3D preview HTML page from mesh data.
 */
export function buildPreviewPage(
  meshes: Output['meshes'],
  options: { title?: string; boardBounds?: [number, number, number][] } = {},
): string {
  const { title } = options;
  const meshData = JSON.stringify(
    meshes.map((m) => ({
      name: m.name,
      color: m.color,
      bounds: m.bounds,
      xyz: toBase64(m.xyz),
      indices: toBase64(m.indices),
    })),
  );

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title || 'PCB Enclosure Preview'}</title>
<style>
  body { margin: 0; background: #e8ebee; }
  #scene { width: 100vw; height: 100vh; }
  canvas { display: block; }
</style>
</head>
<body>
<div id="scene"></div>
<script src="${THREE_CDN}"></script>
<script src="${ORBIT_CDN}"></script>
<script>
const meshData = ${meshData};
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe8ebee);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5000);
camera.up.set(0, 0, 1);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
document.getElementById('scene').appendChild(renderer.domElement);
const control = new THREE.OrbitControls(camera, renderer.domElement);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(-40, -70, 110);
scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xc3c7c8, 2.6));

function decodeBase64(str) {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

for (const m of meshData) {
  const xyz = new Float32Array(decodeBase64(m.xyz));
  const indices = new Uint32Array(decodeBase64(m.indices));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: m.color, roughness: 0.72, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
}

const totalBounds = meshData.reduce((a, m) => {
  for (let i = 0; i < 3; i++) {
    a[0][i] = Math.min(a[0][i], m.bounds[0][i]);
    a[1][i] = Math.max(a[1][i], m.bounds[1][i]);
  }
  return a;
}, [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]]);
const center = totalBounds.map((p, i) => (p[0] + p[1][i]) / 2);
const size = Math.max(1, Math.hypot(totalBounds[0][0] - totalBounds[1][0], totalBounds[0][1] - totalBounds[1][1], totalBounds[0][2] - totalBounds[1][2]));
camera.position.set(...center).add(new THREE.Vector3(-1.1, -1.45, 1.15).normalize().multiplyScalar(size * 2));
camera.lookAt(new THREE.Vector3(...center));
camera.near = size * 0.01;
camera.far = size * 6;

function resize() {
  const w = Math.max(document.getElementById('scene').clientWidth, 1);
  const h = Math.max(document.getElementById('scene').clientHeight, 1);
  renderer.setSize(w, h, false);
  const aspect = w / h;
  const height = (size * 1.12) / Math.min(1, aspect);
  camera.left = (-height * aspect) / 2;
  camera.right = -camera.left;
  camera.top = height / 2;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
control.addEventListener('change', resize);
new ResizeObserver(resize).observe(document.getElementById('scene'));
resize();
</script>
</body>
</html>`;
  return html;
}

/**
 * Encode a typed array as base64 for compact embedding.
 */
function toBase64(arr: Float32Array | Uint32Array): string {
  const bytes = new Uint8Array(arr.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

/**
 * Write the preview page to a dist directory for Cloudflare deployment.
 */
export async function writePreview(html: string, outDir: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'index.html'), html);
}

/**
 * Deploy the preview to Cloudflare Pages via wrangler.
 */
export async function deployPreview(outDir: string, projectName: string): Promise<void> {
  const args = ['pages', 'deploy', outDir, '--project', projectName];
  return new Promise((resolve, reject) => {
    const child = spawn('wrangler', args, { stdio: 'inherit' });
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`Wrangler deployment failed with code ${code}`));
      else resolve();
    });
  });
}