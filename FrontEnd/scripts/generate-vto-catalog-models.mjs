import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

globalThis.FileReader ??= class { result = null; onloadend = null; async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend?.(); } };

const root = resolve(import.meta.dirname, '..');
const exporter = new GLTFExporter();

const palette = {
  aurelio: { frame: '#caa464', metal: true, lens: '#f4f0df', opacity: .08 },
  lorenzo: { frame: '#633516', metal: false, lens: '#e8dfca', opacity: .09 },
  marcello: { frame: '#a3a19b', metal: true, lens: '#edf0ed', opacity: .08 },
  serena: { frame: '#c98f82', metal: true, lens: '#f7e8e2', opacity: .08 },
  vittoria: { frame: '#432014', metal: false, lens: '#d3b88e', opacity: .12 },
};

function material(name, colour, metal) {
  return new THREE.MeshPhysicalMaterial({ name, color: colour, metalness: metal ? .76 : 0, roughness: metal ? .25 : .24, clearcoat: metal ? .35 : .78, clearcoatRoughness: .15, ior: 1.49 });
}

function lensMaterial(name, colour, opacity) {
  return new THREE.MeshPhysicalMaterial({ name, color: colour, transparent: true, opacity, roughness: .035, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false });
}

function shapeRounded(cx, cy, width, height, radius = .28) {
  const hw = width / 2; const hh = height / 2; const r = Math.min(hw, hh) * radius;
  const s = new THREE.Shape();
  s.moveTo(cx - hw + r, cy + hh); s.lineTo(cx + hw - r, cy + hh);
  s.quadraticCurveTo(cx + hw, cy + hh, cx + hw, cy + hh - r);
  s.lineTo(cx + hw, cy - hh + r); s.quadraticCurveTo(cx + hw, cy - hh, cx + hw - r, cy - hh);
  s.lineTo(cx - hw + r, cy - hh); s.quadraticCurveTo(cx - hw, cy - hh, cx - hw, cy - hh + r);
  s.lineTo(cx - hw, cy + hh - r); s.quadraticCurveTo(cx - hw, cy + hh, cx - hw + r, cy + hh);
  return s;
}

function shapeCatEye(cx, width, height, lift = .010) {
  const hw = width / 2; const hh = height / 2; const s = new THREE.Shape();
  s.moveTo(cx - hw, hh + lift); s.quadraticCurveTo(cx - hw * .3, hh * .92, cx + hw * .55, hh * .7);
  s.quadraticCurveTo(cx + hw, hh * .63, cx + hw, hh * .22);
  s.lineTo(cx + hw * .92, -hh * .7); s.quadraticCurveTo(cx + hw * .72, -hh, cx + hw * .12, -hh);
  s.lineTo(cx - hw * .52, -hh); s.quadraticCurveTo(cx - hw, -hh * .72, cx - hw, -hh * .05);
  s.closePath(); return s;
}

function shapeLorenzoLens(cx, side, scale = 1) {
  const s = new THREE.Shape(); const outer = side * 1; const x = (value) => outer * value * scale; const y = (value) => value * scale;
  s.moveTo(cx - x(.026), y(.018));
  s.bezierCurveTo(cx - x(.006), y(.029), cx + x(.021), y(.028), cx + x(.031), y(.014));
  s.bezierCurveTo(cx + x(.040), y(-.001), cx + x(.032), y(-.026), cx + x(.010), y(-.031));
  s.bezierCurveTo(cx - x(.013), y(-.037), cx - x(.034), y(-.024), cx - x(.037), y(-.004));
  s.bezierCurveTo(cx - x(.040), y(.011), cx - x(.035), y(.017), cx - x(.026), y(.018));
  s.closePath(); return s;
}

function shapeSerenaLens(cx, side) {
  const s = new THREE.Shape(); const outer = side * 1;
  s.moveTo(cx - outer * .024, .012);
  s.bezierCurveTo(cx - outer * .008, .019, cx + outer * .019, .031, cx + outer * .034, .023);
  s.bezierCurveTo(cx + outer * .041, .019, cx + outer * .040, .006, cx + outer * .034, -.009);
  s.bezierCurveTo(cx + outer * .029, -.025, cx + outer * .013, -.032, cx - outer * .004, -.032);
  s.bezierCurveTo(cx - outer * .021, -.032, cx - outer * .035, -.020, cx - outer * .036, -.004);
  s.bezierCurveTo(cx - outer * .038, .006, cx - outer * .032, .011, cx - outer * .024, .012);
  s.closePath(); return s;
}

function tube(points, radius, material, segments = 30) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 8, false), material);
}

function productRoot(name) {
  const rootGroup = new THREE.Group(); rootGroup.name = `${name} — experimental image-derived reconstruction`;
  const front = new THREE.Group(); front.name = 'FRAME_FRONT';
  const left = new THREE.Group(); left.name = 'LEFT_TEMPLE';
  const right = new THREE.Group(); right.name = 'RIGHT_TEMPLE';
  rootGroup.add(front, left, right); return { rootGroup, front, left, right };
}

function addAcetateFront(front, { width, height, centre, catEye, frame, lens, rim = .0055, studs = false }) {
  for (const side of [-1, 1]) {
    const cx = side * centre;
    const outer = catEye ? shapeCatEye(cx, width, height) : shapeRounded(cx, 0, width, height, .32);
    const inner = catEye ? shapeCatEye(cx, width - rim * 2, height - rim * 2, .007) : shapeRounded(cx, 0, width - rim * 2, height - rim * 2, .30);
    outer.holes.push(inner);
    const rimMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, { depth: .007, bevelEnabled: true, bevelSegments: 4, bevelSize: .00125, bevelThickness: .001 }), frame);
    rimMesh.position.z = -.0035; front.add(rimMesh);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(inner), lens); glass.position.z = .0022; front.add(glass);
    if (studs) for (const y of [.009, .001]) { const stud = new THREE.Mesh(new THREE.SphereGeometry(.0024, 10, 8), new THREE.MeshStandardMaterial({ color: '#c89e55', metalness: .75, roughness: .28 })); stud.position.set(side * (centre + width / 2 - .006), y, .005); front.add(stud); }
  }
}

function addTortoiseshellColours(geometry) {
  const positions = geometry.getAttribute('position');
  const colours = new Float32Array(positions.count * 3);
  const amber = new THREE.Color('#d77817'); const brown = new THREE.Color('#53210c'); const dark = new THREE.Color('#160905');
  const colour = new THREE.Color();
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index); const y = positions.getY(index); const z = positions.getZ(index);
    const noise = Math.sin(x * 260 + y * 154 + z * 91) + .55 * Math.sin(x * 497 - y * 319) + .22 * Math.sin(y * 701);
    if (noise > .58) colour.copy(amber);
    else if (noise < -.45) colour.copy(dark);
    else colour.copy(brown).lerp(amber, Math.max(0, noise) * .55);
    colours.set([colour.r, colour.g, colour.b], index * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

function addLorenzoFront(front, frame, lens) {
  for (const side of [-1, 1]) {
    const cx = side * .039;
    const outer = shapeLorenzoLens(cx, side);
    const inner = shapeLorenzoLens(cx, side, .84);
    // A smaller independently curved lens opening retains Lorenzo's soft lower corners.
    outer.holes.push(inner);
    const geometry = new THREE.ExtrudeGeometry(outer, { depth: .0085, bevelEnabled: true, bevelSegments: 5, bevelSize: .0015, bevelThickness: .0012 });
    addTortoiseshellColours(geometry);
    const rim = new THREE.Mesh(geometry, frame); rim.position.z = -.00425; front.add(rim);
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(inner), lens); glass.position.z = .0027; front.add(glass);
    for (const y of [.011, .003]) { const stud = new THREE.Mesh(new THREE.SphereGeometry(.0021, 12, 9), new THREE.MeshStandardMaterial({ color: '#d7aa5b', metalness: .82, roughness: .24 })); stud.position.set(side * .073, y, .006); front.add(stud); }
  }
  const bridgeShape = new THREE.Shape();
  bridgeShape.moveTo(-.017, .015); bridgeShape.bezierCurveTo(-.010, .007, -.004, .004, 0, .006); bridgeShape.bezierCurveTo(.004, .004, .010, .007, .017, .015);
  bridgeShape.lineTo(.014, .021); bridgeShape.bezierCurveTo(.007, .014, -.007, .014, -.014, .021); bridgeShape.closePath();
  const bridgeGeometry = new THREE.ExtrudeGeometry(bridgeShape, { depth: .0085, bevelEnabled: true, bevelSegments: 4, bevelSize: .0014, bevelThickness: .001 });
  addTortoiseshellColours(bridgeGeometry); const bridge = new THREE.Mesh(bridgeGeometry, frame); bridge.position.z = -.00425; front.add(bridge);
}

function addSerenaFront(front, frame, lens) {
  for (const side of [-1, 1]) {
    const cx = side * .035;
    const contour = shapeSerenaLens(cx, side);
    const points = contour.getPoints(72).map((point) => new THREE.Vector3(point.x, point.y, 0)); points.push(points[0].clone());
    front.add(tube(points, .00125, frame, 72));
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(contour), lens); glass.position.z = .0013; front.add(glass);
    const padArm = tube([new THREE.Vector3(side * .012, .005, .002), new THREE.Vector3(side * .010, -.004, .006)], .00085, frame, 8); front.add(padArm);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(.003, 12, 9), new THREE.MeshPhysicalMaterial({ name: 'serena_silicone_nose_pad', color: '#f7eee9', transparent: true, opacity: .52, roughness: .18, depthWrite: false }));
    pad.scale.set(.72, 1.12, .28); pad.position.set(side * .009, -.007, .006); front.add(pad);
    const hinge = new THREE.Mesh(new THREE.BoxGeometry(.006, .004, .003), frame); hinge.position.set(side * .072, .010, 0); front.add(hinge);
  }
  front.add(tube([new THREE.Vector3(-.012, .014, 0), new THREE.Vector3(0, .008, .001), new THREE.Vector3(.012, .014, 0)], .00135, frame, 20));
}

function addMetalFront(front, { width, height, centre, catEye, frame, lens }) {
  for (const side of [-1, 1]) {
    const cx = side * centre;
    const contour = catEye ? shapeCatEye(cx, width, height, .006) : shapeRounded(cx, 0, width, height, .26);
    const points = contour.getPoints(56).map((point) => new THREE.Vector3(point.x, point.y, 0));
    points.push(points[0].clone());
    front.add(tube(points, .00145, frame, 56));
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(contour), lens); glass.position.z = .0014; front.add(glass);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(.0032, 10, 8), new THREE.MeshPhysicalMaterial({ name: 'nose_pad', color: '#e7dfd6', transparent: true, opacity: .48, roughness: .2, depthWrite: false }));
    pad.scale.set(.75, 1.2, .35); pad.position.set(side * .0105, -.006, .006); front.add(pad);
  }
}

function addBridge(front, frame, metal, width) {
  if (metal) { front.add(tube([new THREE.Vector3(-width / 2, .006, 0), new THREE.Vector3(0, -.001, .001), new THREE.Vector3(width / 2, .006, 0)], .0016, frame, 16)); return; }
  const s = new THREE.Shape(); s.moveTo(-width / 2, .010); s.quadraticCurveTo(0, -.001, width / 2, .010); s.lineTo(width / 2 - .002, .016); s.quadraticCurveTo(0, .009, -width / 2 + .002, .016); s.closePath();
  const bridge = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .007, bevelEnabled: true, bevelSegments: 3, bevelSize: .001, bevelThickness: .001 }), frame); bridge.position.z = -.0035; front.add(bridge);
}

function addTemples(left, right, frame, hingeX, materialKind) {
  for (const [side, parent] of [[-1, left], [1, right]]) {
    const start = side * hingeX;
    const radius = materialKind === 'metal' ? .0015 : .0035;
    const arm = tube([
      new THREE.Vector3(start, .004, -.002), new THREE.Vector3(side * (hingeX + .004), .006, -.028),
      new THREE.Vector3(side * (hingeX + .005), .003, -.078), new THREE.Vector3(side * hingeX, -.004, -.120),
      new THREE.Vector3(side * (hingeX - .010), -.022, -.136), new THREE.Vector3(side * (hingeX - .017), -.033, -.132),
    ], radius, frame, 36);
    parent.add(arm);
  }
}

function makeAurelio() {
  const { rootGroup, front, left, right } = productRoot('AURELIO'); const p = palette.aurelio; const frame = material('aurelio_champagne_metal', p.frame, true); const lens = lensMaterial('aurelio_lens', p.lens, p.opacity);
  addMetalFront(front, { width: .057, height: .040, centre: .037, catEye: false, frame, lens }); addBridge(front, frame, true, .018); addTemples(left, right, frame, .070, 'metal'); return rootGroup;
}
function makeLorenzo() {
  const { rootGroup, front, left, right } = productRoot('LORENZO'); const p = palette.lorenzo; const frame = material('lorenzo_tortoiseshell_acetate_variegated', p.frame, false); frame.vertexColors = true; const lens = lensMaterial('lorenzo_lens', p.lens, p.opacity);
  addLorenzoFront(front, frame, lens); addTemples(left, right, frame, .075, 'acetate'); return rootGroup;
}
function makeMarcello() {
  const { rootGroup, front, left, right } = productRoot('MARCELLO'); const p = palette.marcello; const frame = material('marcello_brushed_titanium', p.frame, true); const lens = lensMaterial('marcello_lens', p.lens, p.opacity);
  addMetalFront(front, { width: .060, height: .040, centre: .037, catEye: false, frame, lens }); addBridge(front, frame, true, .018); addTemples(left, right, frame, .070, 'metal'); return rootGroup;
}
function makeSerena() {
  const { rootGroup, front, left, right } = productRoot('SERENA'); const p = palette.serena; const frame = material('serena_rose_gold_metal', p.frame, true); const lens = lensMaterial('serena_lens', p.lens, p.opacity);
  addSerenaFront(front, frame, lens); addTemples(left, right, frame, .074, 'metal'); return rootGroup;
}
function makeVittoria() {
  const { rootGroup, front, left, right } = productRoot('VITTORIA'); const p = palette.vittoria; const frame = material('vittoria_espresso_acetate', p.frame, false); const lens = lensMaterial('vittoria_lens', p.lens, p.opacity);
  addAcetateFront(front, { width: .067, height: .054, centre: .039, catEye: true, frame, lens, rim: .0065, studs: false }); addBridge(front, frame, false, .022); addTemples(left, right, frame, .078, 'acetate'); return rootGroup;
}

const definitions = [
  ['aurelio', 'AURELIO', makeAurelio, palette.aurelio, { lensWidth: 57, lensHeight: 40, bridge: 18, material: 'champagne-gold metal' }],
  ['lorenzo', 'LORENZO', makeLorenzo, palette.lorenzo, { lensWidth: 61, lensHeight: 47, bridge: 20, material: 'tortoiseshell acetate' }],
  ['marcello', 'MARCELLO', makeMarcello, palette.marcello, { lensWidth: 60, lensHeight: 40, bridge: 18, material: 'brushed silver titanium' }],
  ['serena', 'SERENA', makeSerena, palette.serena, { lensWidth: 55, lensHeight: 43, bridge: 16, material: 'rose-gold metal' }],
  ['vittoria', 'VITTORIA', makeVittoria, palette.vittoria, { lensWidth: 67, lensHeight: 54, bridge: 22, material: 'espresso acetate' }],
];

for (const [slug, name, build, specification, detail] of definitions) {
  const destination = resolve(root, `public/virtual-try-on/products/demo-${slug}`); mkdirSync(destination, { recursive: true });
  const scene = build(); scene.updateMatrixWorld(true);
  const frameFront = scene.getObjectByName('FRAME_FRONT');
  if (!frameFront) throw new Error(`${name} is missing its FRAME_FRONT group.`);
  const measuredFrontWidthMm = Number((new THREE.Box3().setFromObject(frameFront).getSize(new THREE.Vector3()).x * 1000).toFixed(2));
  const glb = await new Promise((resolveExport, reject) => exporter.parse(scene, resolveExport, reject, { binary: true, onlyVisible: true }));
  const file = `${slug}.experimental.glb`; writeFileSync(resolve(destination, file), Buffer.from(glb));
  writeFileSync(resolve(destination, 'product.development.json'), JSON.stringify({
    id: `demo:${slug}`, name, status: 'development-active-experimental', sourceImages: [`/images/demo-products/${slug}.webp`],
    provenance: { frame: 'manual reconstruction from one authorised three-quarter catalogue photograph', measurements: 'GLB front width measured after export; other dimensions are estimated and not manufacturer verified', limitations: 'front, side, top and manufacturer dimensions are required before production approval' },
    asset: { file, originM: [0, 0, 0], rotationDeg: [0, 0, 0] },
    frame: { measuredFrontWidthMm, estimatedLensWidthMm: detail.lensWidth, estimatedLensHeightMm: detail.lensHeight, estimatedBridgeMm: detail.bridge, material: detail.material },
    fit: { offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 },
    lens: { tint: specification.lens, opacity: specification.opacity, roughness: .035, reflection: 1, materialNames: ['lens'] },
  }, null, 2));
}
