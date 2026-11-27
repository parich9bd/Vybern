import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';

const root = resolve(import.meta.dirname, '..');
const products = [
  { id: 'demo:aurelio', manifest: 'public/virtual-try-on/products/demo-aurelio/product.development.json', expectedWidthRangeMm: [115, 165], required: true },
  { id: 'demo:lorenzo', manifest: 'public/virtual-try-on/products/demo-lorenzo/product.development.json', expectedWidthRangeMm: [115, 165], required: true },
  { id: 'demo:marcello', manifest: 'public/virtual-try-on/products/demo-marcello/product.development.json', expectedWidthRangeMm: [115, 165], required: true },
  { id: 'demo:serena', manifest: 'public/virtual-try-on/products/demo-serena/product.development.json', expectedWidthRangeMm: [115, 165], required: true },
  { id: 'demo:vittoria', manifest: 'public/virtual-try-on/products/demo-vittoria/product.development.json', expectedWidthRangeMm: [115, 165], required: true },
  { id: 'demo:vittoria-candidate', manifest: 'public/virtual-try-on/products/demo-vittoria/product.blender-candidate.json', expectedWidthRangeMm: [115, 175], required: false },
  {
    id: 'demo:valentino-refined',
    manifest: 'public/virtual-try-on/products/demo-valentino/product.development.json',
    expectedWidthRangeMm: [115, 165],
    required: true,
  },
  {
    id: 'demo:valentino-candidate',
    manifest: 'public/virtual-try-on/products/demo-valentino/product.candidate.json',
    expectedWidthRangeMm: [115, 165],
    required: false,
  },
  {
    id: 'demo:valentino',
    manifest: 'public/virtual-try-on/products/demo-valentino/product.json',
    expectedWidthRangeMm: [115, 165],
    required: false,
  },
  {
    id: 'reference:khronos',
    manifest: 'public/virtual-try-on/products/sunglasses-khronos/product.json',
    expectedWidthRangeMm: [115, 165],
    required: true,
  },
];

function parseGlb(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) {
    throw new Error('Expected a binary glTF 2.0 (GLB) file.');
  }

  let offset = 12;
  let json;
  let binary = null;
  while (offset < buffer.byteLength) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const chunk = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk));
    if (type === 0x004e4942) binary = chunk;
    offset += length + 8;
  }
  if (!json || !binary) throw new Error('The GLB is missing its JSON or binary chunk.');
  return { json, binary };
}

function componentBytes(componentType) {
  return { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[componentType] ?? 0;
}

function componentCount(type) {
  return { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type] ?? 0;
}

function accessorBounds(document, accessorIndex) {
  const accessor = document.accessors?.[accessorIndex];
  if (!accessor?.min || !accessor?.max || accessor.type !== 'VEC3') {
    throw new Error(`POSITION accessor ${accessorIndex} has no VEC3 bounds.`);
  }
  const values = [...accessor.min, ...accessor.max];
  if (!values.every(Number.isFinite)) throw new Error(`POSITION accessor ${accessorIndex} contains non-finite bounds.`);
  return new THREE.Box3(
    new THREE.Vector3(...accessor.min),
    new THREE.Vector3(...accessor.max),
  );
}

function accessorIsFinite(document, binary, accessorIndex) {
  const accessor = document.accessors?.[accessorIndex];
  const view = document.bufferViews?.[accessor?.bufferView];
  if (!accessor || !view || accessor.componentType !== 5126) return true;
  const stride = view.byteStride ?? componentBytes(accessor.componentType) * componentCount(accessor.type);
  const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  const values = componentCount(accessor.type);
  const bytes = new DataView(binary.buffer, binary.byteOffset, binary.byteLength);
  for (let item = 0; item < accessor.count; item += 1) {
    for (let component = 0; component < values; component += 1) {
      if (!Number.isFinite(bytes.getFloat32(offset + item * stride + component * 4, true))) return false;
    }
  }
  return true;
}

function nodeMatrix(node) {
  if (node.matrix) return new THREE.Matrix4().fromArray(node.matrix);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...(node.translation ?? [0, 0, 0])),
    new THREE.Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
    new THREE.Vector3(...(node.scale ?? [1, 1, 1])),
  );
}

function unionTransformedBox(target, box, matrix) {
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) target.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
    }
  }
}

function inspect(document, binary) {
  const sceneIndex = document.scene ?? 0;
  const roots = document.scenes?.[sceneIndex]?.nodes ?? [];
  const bounds = new THREE.Box3();
  const frameFrontBounds = new THREE.Box3();
  const materialIndices = new Set();
  let meshCount = 0;
  let triangles = 0;
  let finitePositions = true;

  const visit = (nodeIndex, parent, isFrameFront = false) => {
    const node = document.nodes?.[nodeIndex];
    if (!node) throw new Error(`Scene references missing node ${nodeIndex}.`);
    const world = parent.clone().multiply(nodeMatrix(node));
    const frameFront = isFrameFront || node.name === 'FRAME_FRONT';
    if (node.mesh !== undefined) {
      const mesh = document.meshes?.[node.mesh];
      if (!mesh) throw new Error(`Node ${nodeIndex} references missing mesh ${node.mesh}.`);
      meshCount += 1;
      for (const primitive of mesh.primitives ?? []) {
        const position = primitive.attributes?.POSITION;
        if (position === undefined) throw new Error(`Mesh ${node.mesh} has no POSITION attribute.`);
        unionTransformedBox(bounds, accessorBounds(document, position), world);
        if (frameFront) unionTransformedBox(frameFrontBounds, accessorBounds(document, position), world);
        finitePositions &&= accessorIsFinite(document, binary, position);
        const count = primitive.indices === undefined
          ? document.accessors[position].count
          : document.accessors[primitive.indices].count;
        triangles += count / 3;
        if (primitive.material !== undefined) materialIndices.add(primitive.material);
      }
    }
    for (const child of node.children ?? []) visit(child, world, frameFront);
  };

  roots.forEach((node) => visit(node, new THREE.Matrix4()));
  const dimensionsM = bounds.getSize(new THREE.Vector3());
  const frameFrontDimensionsM = frameFrontBounds.isEmpty()
    ? null
    : frameFrontBounds.getSize(new THREE.Vector3());
  return {
    meshCount,
    triangleCount: triangles,
    materialCount: materialIndices.size,
    finitePositions,
    boundsM: {
      min: bounds.min.toArray(),
      max: bounds.max.toArray(),
      dimensions: dimensionsM.toArray(),
    },
    dimensionsMm: dimensionsM.multiplyScalar(1000).toArray(),
    frameFrontDimensionsMm: frameFrontDimensionsM?.multiplyScalar(1000).toArray() ?? null,
    materials: [...materialIndices].map((index) => document.materials?.[index]).map((material) => ({
      name: material?.name ?? '(unnamed)',
      alphaMode: material?.alphaMode ?? 'OPAQUE',
      baseColor: material?.pbrMetallicRoughness?.baseColorFactor ?? null,
    })),
  };
}

let failed = false;
const assetFiles = new Set();
for (const product of products) {
  const manifestPath = resolve(root, product.manifest);
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const glbPath = resolve(manifestPath, '..', manifest.asset.file);
  const { json, binary } = parseGlb(await readFile(glbPath));
  const report = inspect(json, binary);
  const mappingMatches = manifest.id === product.id
    || product.id.startsWith('reference:')
    || (product.id.startsWith('demo:valentino-') && manifest.id === 'demo:valentino')
    || (product.id === 'demo:vittoria-candidate' && manifest.id === 'demo:vittoria');
  const assetIsUnique = !assetFiles.has(glbPath);
  assetFiles.add(glbPath);
  const [widthMm] = report.frameFrontDimensionsMm ?? report.dimensionsMm;
  const validWidth = widthMm >= product.expectedWidthRangeMm[0] && widthMm <= product.expectedWidthRangeMm[1];
  const valid = report.finitePositions && report.meshCount > 0 && report.triangleCount > 0 && validWidth && mappingMatches && assetIsUnique;
  failed ||= product.required && !valid;
  console.log(JSON.stringify({
    product: product.id,
    manifest: product.manifest,
    asset: manifest.asset.file,
    mappingMatches,
    assetIsUnique,
    originM: manifest.asset.originM ?? [0, 0, 0],
    rotationDeg: manifest.asset.rotationDeg ?? [0, 0, 0],
    fit: manifest.fit ?? null,
    ...report,
    widthValidationMm: product.expectedWidthRangeMm,
    required: product.required,
    valid,
  }, null, 2));
}

if (failed) process.exitCode = 1;
