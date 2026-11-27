import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// Node needs a tiny FileReader shim for GLTFExporter. No browser or remote service is used.
globalThis.FileReader ??= class {
  result = null;
  onloadend = null;
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
};

const root = resolve(import.meta.dirname, '..');
const destination = resolve(root, 'public/virtual-try-on/products/demo-valentino');
mkdirSync(destination, { recursive: true });

// This is an estimated, image-derived prototype — not manufacturer-verified geometry.
// Coordinates are metres. The bridge contact point is the origin; the front faces +Z.
const targetFrontWidthM = .150;
const acetate = new THREE.MeshPhysicalMaterial({
  name: 'valentino_black_acetate', color: '#100f0e', roughness: .18,
  clearcoat: .82, clearcoatRoughness: .12,
});
const lens = new THREE.MeshPhysicalMaterial({
  name: 'valentino_clear_lens', color: '#d9e0dd', transparent: true, opacity: .16,
  roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false,
});
const gold = new THREE.MeshPhysicalMaterial({
  name: 'valentino_pyramid_stud', color: '#b98b45', metalness: .88, roughness: .22,
});
const nosePad = new THREE.MeshPhysicalMaterial({
  name: 'valentino_nose_pad', color: '#d9d1c8', transparent: true, opacity: .5,
  roughness: .25, depthWrite: false,
});
const group = new THREE.Group();
group.name = 'VALENTINO — estimated image-derived candidate';
const frameFront = new THREE.Group();
frameFront.name = 'FRAME_FRONT';
const temples = new THREE.Group();
temples.name = 'TEMPLES';
group.add(frameFront, temples);

function lensContour(cx, cy, width, height, inset = 0) {
  const halfW = width / 2 - inset;
  const halfH = height / 2 - inset;
  const radius = Math.min(halfW, halfH) * .26;
  const shape = new THREE.Shape();
  shape.moveTo(cx - halfW + radius, cy + halfH);
  shape.lineTo(cx + halfW - radius, cy + halfH);
  shape.quadraticCurveTo(cx + halfW, cy + halfH, cx + halfW, cy + halfH - radius);
  shape.lineTo(cx + halfW * .91, cy - halfH + radius * .4);
  shape.quadraticCurveTo(cx + halfW * .81, cy - halfH, cx + halfW - radius * 1.25, cy - halfH);
  shape.lineTo(cx - halfW + radius * .95, cy - halfH);
  shape.quadraticCurveTo(cx - halfW * .93, cy - halfH + radius * .25, cx - halfW, cy - halfH + radius * 1.5);
  shape.lineTo(cx - halfW, cy + halfH - radius);
  shape.quadraticCurveTo(cx - halfW, cy + halfH, cx - halfW + radius, cy + halfH);
  return shape;
}

function addFrame(cx) {
  const outer = lensContour(cx, 0, .066, .050);
  const inner = lensContour(cx, 0, .054, .038);
  outer.holes.push(inner);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, {
    depth: .007, bevelEnabled: true, bevelSegments: 3, bevelSize: .0015, bevelThickness: .001,
  }), acetate);
  frame.position.z = -.0035;
  frameFront.add(frame);

  const glass = new THREE.Mesh(new THREE.ShapeGeometry(inner), lens);
  glass.position.z = .0025;
  frameFront.add(glass);
}

const centreX = .038;
addFrame(-centreX);
addFrame(centreX);

// A sculpted keyhole bridge following the reference's shallow arched construction.
const bridge = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-.014, .010, 0),
  new THREE.Vector3(-.007, .004, .001),
  new THREE.Vector3(0, .003, .001),
  new THREE.Vector3(.007, .004, .001),
  new THREE.Vector3(.014, .010, 0),
]);
frameFront.add(new THREE.Mesh(new THREE.TubeGeometry(bridge, 20, .0046, 10, false), acetate));

for (const side of [-1, 1]) {
  const hingeX = side * .073;
  const hinge = new THREE.Mesh(new THREE.BoxGeometry(.007, .014, .008), acetate);
  hinge.position.set(hingeX, .003, -.001);
  hinge.geometry.translate(side * .001, 0, 0);
  frameFront.add(hinge);

  const templeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(hingeX, .006, -.002),
    new THREE.Vector3(side * .100, .010, -.029),
    new THREE.Vector3(side * .117, .008, -.074),
    new THREE.Vector3(side * .108, -.008, -.125),
    new THREE.Vector3(side * .100, -.028, -.137),
  ]);
  temples.add(new THREE.Mesh(new THREE.TubeGeometry(templeCurve, 32, .0041, 10, false), acetate));

  const stud = new THREE.Mesh(new THREE.OctahedronGeometry(.0042, 0), gold);
  stud.scale.set(1, 1, .34);
  stud.position.set(side * .067, .010, .0055);
  frameFront.add(stud);

  const pad = new THREE.Mesh(new THREE.SphereGeometry(.004, 12, 8), nosePad);
  pad.scale.set(.8, 1.15, .42);
  pad.position.set(side * .0105, -.006, .008);
  frameFront.add(pad);
}

// The explicit scale protects the exported front width from accidental authoring-unit drift.
group.scale.setScalar(targetFrontWidthM / .150);
group.updateMatrixWorld(true);

const exporter = new GLTFExporter();
const glb = await new Promise((resolveExport, reject) => exporter.parse(group, resolveExport, reject, {
  binary: true,
  onlyVisible: true,
}));

writeFileSync(resolve(destination, 'valentino.candidate.glb'), Buffer.from(glb));
writeFileSync(resolve(destination, 'product.candidate.json'), JSON.stringify({
  id: 'demo:valentino',
  name: 'VALENTINO',
  status: 'development-active-candidate',
  sourceImages: ['/images/demo-products/valentino.webp'],
  provenance: {
    frame: 'manual reconstruction from one authorised three-quarter catalogue photograph',
    measurements: 'estimated from the Khronos 150.5 mm reference frame; not manufacturer verified',
    limitations: 'front, side, top and manufacturer measurement references are still required before production use',
  },
  asset: { file: 'valentino.candidate.glb', originM: [0, 0, 0], rotationDeg: [0, 0, 0] },
  frame: { estimatedWidthMm: 150, estimatedLensWidthMm: 54, estimatedLensHeightMm: 38, estimatedBridgeMm: 18 },
  fit: { offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 },
  lens: { tint: '#d9e0dd', opacity: .16, roughness: .04, reflection: 1, materialNames: ['lens'] },
}, null, 2));
