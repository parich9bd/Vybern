import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

globalThis.FileReader ??= class {
  result = null;
  onloadend = null;
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
};

const root = resolve(import.meta.dirname, '..');
const destination = resolve(root, 'public/virtual-try-on/products/demo-valentino');
mkdirSync(destination, { recursive: true });

// Image-derived development candidate. Metres; bridge centre is origin; frame faces +Z.
const acetate = new THREE.MeshPhysicalMaterial({
  name: 'valentino_black_acetate', color: '#110f0e', roughness: .26,
  clearcoat: .88, clearcoatRoughness: .16, ior: 1.49,
});
const lens = new THREE.MeshPhysicalMaterial({
  name: 'valentino_clear_lens', color: '#e8eeea', transparent: true, opacity: .1,
  roughness: .025, metalness: 0, clearcoat: 1, clearcoatRoughness: .015, depthWrite: false,
});
const gold = new THREE.MeshPhysicalMaterial({
  name: 'valentino_pyramid_stud', color: '#c59a52', metalness: .84, roughness: .24,
});

const rootGroup = new THREE.Group();
rootGroup.name = 'VALENTINO — refined image-derived candidate';
const frameFront = new THREE.Group();
frameFront.name = 'FRAME_FRONT';
const leftTemple = new THREE.Group();
leftTemple.name = 'LEFT_TEMPLE';
const rightTemple = new THREE.Group();
rightTemple.name = 'RIGHT_TEMPLE';
rootGroup.add(frameFront, leftTemple, rightTemple);

function softSquare(cx, width, height, inset = 0) {
  const hw = width / 2 - inset;
  const hh = height / 2 - inset;
  const r = Math.min(hw, hh) * .34;
  const shape = new THREE.Shape();
  shape.moveTo(cx - hw + r, hh);
  shape.lineTo(cx + hw - r, hh);
  shape.quadraticCurveTo(cx + hw, hh, cx + hw, hh - r);
  shape.lineTo(cx + hw * .93, -hh + r * .65);
  shape.quadraticCurveTo(cx + hw * .86, -hh, cx + hw - r * 1.1, -hh);
  shape.lineTo(cx - hw + r * .9, -hh);
  shape.quadraticCurveTo(cx - hw * .92, -hh + r * .5, cx - hw, -hh + r * 1.7);
  shape.lineTo(cx - hw, hh - r);
  shape.quadraticCurveTo(cx - hw, hh, cx - hw + r, hh);
  return shape;
}

function addRim(cx) {
  const outer = softSquare(cx, .066, .050);
  const opening = softSquare(cx, .053, .037);
  outer.holes.push(opening);
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, {
    depth: .0072, bevelEnabled: true, bevelSegments: 4, bevelSize: .00145, bevelThickness: .001,
  }), acetate);
  rim.position.z = -.0036;
  frameFront.add(rim);

  const glass = new THREE.Mesh(new THREE.ShapeGeometry(opening), lens);
  glass.position.z = .0022;
  frameFront.add(glass);
}

addRim(-.038);
addRim(.038);

// The photograph shows a substantial shallow keyhole bridge rather than a tubular wire.
const bridge = new THREE.Shape();
bridge.moveTo(-.016, .010);
bridge.quadraticCurveTo(-.008, .001, 0, .002);
bridge.quadraticCurveTo(.008, .001, .016, .010);
bridge.lineTo(.014, .017);
bridge.quadraticCurveTo(0, .010, -.014, .017);
bridge.closePath();
const bridgeMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(bridge, {
  depth: .0072, bevelEnabled: true, bevelSegments: 4, bevelSize: .00135, bevelThickness: .001,
}), acetate);
bridgeMesh.position.z = -.0036;
frameFront.add(bridgeMesh);

function addHinge(side) {
  const x = side * .073;
  const block = new THREE.Mesh(new THREE.BoxGeometry(.008, .014, .008), acetate);
  block.position.set(x, .003, -.001);
  frameFront.add(block);

  const stud = new THREE.Mesh(new THREE.OctahedronGeometry(.004, 0), gold);
  stud.scale.set(1, 1, .34);
  stud.position.set(side * .067, .010, .0053);
  frameFront.add(stud);
}

function addTemple(side, parent) {
  addHinge(side);
  // All points stay near the hinge's lateral position. The arm travels backwards along -Z,
  // then only moves inwards around the ear, preventing the previous outward visual loop.
  const arm = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * .076, .006, -.003),
    new THREE.Vector3(side * .079, .007, -.026),
    new THREE.Vector3(side * .080, .005, -.074),
    new THREE.Vector3(side * .076, -.002, -.118),
    new THREE.Vector3(side * .069, -.018, -.138),
    new THREE.Vector3(side * .062, -.033, -.137),
  ]);
  const temple = new THREE.Mesh(new THREE.TubeGeometry(arm, 36, .0038, 10, false), acetate);
  parent.add(temple);
}

addTemple(-1, leftTemple);
addTemple(1, rightTemple);
rootGroup.updateMatrixWorld(true);

const exporter = new GLTFExporter();
const glb = await new Promise((resolveExport, reject) => exporter.parse(rootGroup, resolveExport, reject, {
  binary: true,
  onlyVisible: true,
}));

writeFileSync(resolve(destination, 'valentino.refined.glb'), Buffer.from(glb));
writeFileSync(resolve(destination, 'product.development.json'), JSON.stringify({
  id: 'demo:valentino',
  name: 'VALENTINO',
  status: 'development-active-refined-candidate',
  sourceImages: ['/images/demo-products/valentino.webp'],
  provenance: {
    frame: 'manual reconstruction from one authorised three-quarter catalogue photograph',
    measurements: 'mesh front width measured after export; other dimensions are estimated and not manufacturer verified',
    assumptions: 'acetate keyhole bridge, no exposed adjustable nose pads, rearward-curving acetate temples',
    limitations: 'orthographic front, side, top and manufacturer dimensions are required before production activation',
  },
  asset: { file: 'valentino.refined.glb', originM: [0, 0, 0], rotationDeg: [0, 0, 0] },
  frame: { measuredFrontWidthMm: 154, estimatedLensWidthMm: 53, estimatedLensHeightMm: 37, estimatedBridgeMm: 18 },
  fit: { offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 },
  lens: { tint: '#e8eeea', opacity: .1, roughness: .025, reflection: 1, materialNames: ['lens'] },
}, null, 2));
