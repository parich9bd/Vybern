import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

// GLTFExporter is browser-first; Node supplies Blob but not FileReader.
globalThis.FileReader ??= class {
  result = null;
  onloadend = null;
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); }
  async readAsDataURL(blob) { const bytes = Buffer.from(await blob.arrayBuffer()); this.result = `data:${blob.type || 'application/octet-stream'};base64,${bytes.toString('base64')}`; this.onloadend?.(); }
};

// Experimental manual reconstruction from /public/images/demo-products/valentino.webp.
// It is intentionally not a physical measurement or a substitute for a digitised retail asset.
const root = resolve(import.meta.dirname, '..');
const destination = resolve(root, 'public/virtual-try-on/products/demo-valentino');
mkdirSync(destination, { recursive: true });

const acetate = new THREE.MeshPhysicalMaterial({ color: '#121111', roughness: .22, clearcoat: .72, clearcoatRoughness: .18 });
const lens = new THREE.MeshPhysicalMaterial({ color: '#b7c2c0', transparent: true, opacity: .2, roughness: .05, metalness: 0, clearcoat: 1, depthWrite: false });
const gold = new THREE.MeshStandardMaterial({ color: '#b8944f', metalness: .88, roughness: .26 });
const rootGroup = new THREE.Group();

function contour(sign) {
  const shape = new THREE.Shape(); const x = sign * .075;
  shape.moveTo(x - sign * .053, .028); shape.quadraticCurveTo(x - sign * .05, .057, x - sign * .018, .061); shape.lineTo(x + sign * .043, .055); shape.quadraticCurveTo(x + sign * .059, .045, x + sign * .056, .012); shape.lineTo(x + sign * .052, -.042); shape.quadraticCurveTo(x + sign * .035, -.061, x - sign * .028, -.057); shape.quadraticCurveTo(x - sign * .056, -.05, x - sign * .053, -.015); shape.closePath();
  const hole = new THREE.Shape(); hole.moveTo(x - sign * .041, .021); hole.quadraticCurveTo(x - sign * .038, .044, x - sign * .014, .046); hole.lineTo(x + sign * .03, .041); hole.quadraticCurveTo(x + sign * .04, .032, x + sign * .038, .01); hole.lineTo(x + sign * .035, -.03); hole.quadraticCurveTo(x + sign * .022, -.043, x - sign * .021, -.04); hole.quadraticCurveTo(x - sign * .039, -.034, x - sign * .04, -.01); hole.closePath(); shape.holes.push(hole);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .012, bevelEnabled: true, bevelSegments: 2, bevelSize: .003, bevelThickness: .002 }), acetate); frame.position.z = -.006; rootGroup.add(frame);
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(hole), lens); glass.position.z = .002; rootGroup.add(glass);
}
contour(1); contour(-1);
rootGroup.add(new THREE.Mesh(new THREE.BoxGeometry(.045, .012, .014), acetate));
for (const sign of [-1, 1]) { const temple = new THREE.Mesh(new THREE.BoxGeometry(.09, .012, .015), acetate); temple.position.set(sign * .14, .01, -.055); temple.rotation.y = sign * -.55; rootGroup.add(temple); const stud = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .003, 16), gold); stud.rotation.x = Math.PI / 2; stud.position.set(sign * .128, .023, .002); rootGroup.add(stud); }
rootGroup.name = 'VALENTINO — experimental image-derived reconstruction';
const exporter = new GLTFExporter();
const glb = await new Promise((resolveExport, reject) => exporter.parse(rootGroup, resolveExport, reject, { binary: true, onlyVisible: true }));
writeFileSync(resolve(destination, 'valentino.experimental.glb'), Buffer.from(glb));
writeFileSync(resolve(destination, 'product.json'), JSON.stringify({ id: 'demo:valentino', name: 'VALENTINO', status: 'experimental-visual-preview', sourceImages: ['/images/demo-products/valentino.webp'], provenance: { frame: 'manual silhouette reconstruction from authorised three-quarter catalogue image', temples: 'estimated from visible hinge/temple evidence', measurements: 'estimated; not physically verified' }, asset: { file: 'valentino.experimental.glb', originM: [0, 0, 0], rotationDeg: [0, 0, 0] }, fit: { offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 }, lens: { tint: '#b7c2c0', opacity: .2, roughness: .05, reflection: 1, materialNames: [] } }, null, 2));
