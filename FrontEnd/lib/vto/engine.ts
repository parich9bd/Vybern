import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
export type ProductManifest = Readonly<{
    id: string;
    name: string;
    status?: string;
    frame?: {
        measuredFrontWidthMm?: number;
        declaredFrontWidthMm?: number;
        estimatedWidthMm?: number;
        widthMm?: number;
        estimatedLensWidthMm?: number;
        estimatedLensHeightMm?: number;
        estimatedBridgeMm?: number;
    };
    asset: {
        file: string;
        originM?: readonly number[];
        rotationDeg?: readonly number[];
    };
    fit?: {
        offsetMm?: readonly number[];
        tiltDeg?: number;
        scale?: number;
        anchorBlend?: number;
    };
    lens?: {
        materialNames?: readonly string[];
        tint?: string;
        opacity?: number;
        roughness?: number;
        reflection?: number;
        reflectionLayer?: boolean;
    };
}>;
export type FitInput = Readonly<{
    scale?: number;
    dyMm?: number;
    dzMm?: number;
    tiltDeg?: number;
}>;
export type VtoRenderMode = 'baseline' | 'photorealistic';
export type CanonicalModel = Readonly<{
    positions: Float32Array;
    indices: Uint32Array;
}>;

export type LensConfig = NonNullable<ProductManifest['lens']>;
const DEG = Math.PI / 180;

type CacheEntry<T> = Readonly<{ value: T; usedAt: number }>;

/**
 * Keeps recently selected models warm without ever evicting the model attached
 * to the live scene. It is deliberately independent of Three.js so its
 * ownership rules can be regression-tested without WebGL.
 */
export class BoundedAssetCache<T extends object> {
    private readonly entries = new Map<string, CacheEntry<T>>();
    private active: T | null = null;
    private clock = 0;
    constructor(private readonly maximum: number, private readonly disposeValue: (value: T) => void) { }
    get(key: string) {
        const entry = this.entries.get(key);
        if (!entry)
            return null;
        this.entries.set(key, { value: entry.value, usedAt: ++this.clock });
        return entry.value;
    }
    set(key: string, value: T) {
        const previous = this.entries.get(key)?.value;
        if (previous && previous !== value && previous !== this.active)
            this.disposeValue(previous);
        this.entries.set(key, { value, usedAt: ++this.clock });
        this.evict();
        return value;
    }
    setActive(value: T | null) {
        this.active = value;
        this.evict();
    }
    find(predicate: (value: T) => boolean) {
        for (const { value } of this.entries.values()) {
            if (predicate(value)) return value;
        }
        return null;
    }
    clear() {
        const disposed = new Set<T>();
        this.entries.forEach(({ value }) => {
            if (!disposed.has(value)) {
                disposed.add(value);
                this.disposeValue(value);
            }
        });
        this.entries.clear();
        this.active = null;
    }
    get size() { return this.entries.size; }
    private evict() {
        while (this.entries.size > this.maximum) {
            const candidate = [...this.entries.entries()]
                .filter(([, entry]) => entry.value !== this.active)
                .sort(([, a], [, b]) => a.usedAt - b.usedAt)[0];
            if (!candidate)
                return;
            this.entries.delete(candidate[0]);
            this.disposeValue(candidate[1].value);
        }
    }
}

export function disposeObject3DResources(root: THREE.Object3D) {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    root.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        geometries.add(object.geometry);
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
        objectMaterials.forEach((material) => {
            materials.add(material);
            Object.values(material).forEach((value) => {
                if (value instanceof THREE.Texture) textures.add(value);
            });
        });
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    textures.forEach((texture) => texture.dispose());
}

export function isLensMaterial(material: THREE.Material, materialNames: readonly string[] = []) {
    const names = materialNames.map((name) => name.toLowerCase());
    if (names.length > 0) return names.some((name) => material.name.toLowerCase().includes(name));
    return material instanceof THREE.MeshPhysicalMaterial && material.transmission > 0
        || /lens|glass/.test(material.name.toLowerCase());
}

export function createOpticalLensMaterial(original: THREE.MeshPhysicalMaterial, config?: LensConfig) {
    const transmission = original.transmission;
    const lens = new THREE.MeshPhysicalMaterial({
        name: original.name,
        color: config?.tint ?? original.color,
        map: original.map,
        normalMap: original.normalMap,
        normalScale: original.normalScale,
        roughnessMap: original.roughnessMap,
        aoMap: original.aoMap,
        alphaMap: original.alphaMap,
        transparent: true,
        opacity: config?.opacity ?? (transmission > 0 ? THREE.MathUtils.clamp(1 - transmission * .9, .08, .95) : original.opacity),
        roughness: config?.roughness ?? Math.min(original.roughness, .08),
        metalness: 0,
        clearcoat: 1,
        clearcoatRoughness: .03,
        ior: original.ior || 1.5,
        depthWrite: false,
        side: THREE.FrontSide,
        envMapIntensity: config?.reflection ?? 1,
    });
    if (original.iridescence > 0) {
        lens.iridescence = original.iridescence;
        lens.iridescenceIOR = original.iridescenceIOR;
        lens.iridescenceThicknessMinimum = original.iridescenceThicknessMinimum;
        lens.iridescenceThicknessMaximum = original.iridescenceThicknessMaximum;
        lens.iridescenceMap = original.iridescenceMap;
        lens.iridescenceThicknessMap = original.iridescenceThicknessMap;
    }
    return lens;
}

export function createLensReflectionMaterial(config?: LensConfig) {
    return new THREE.MeshStandardMaterial({
        color: 0x000000,
        roughness: Math.min(config?.roughness ?? .04, .1),
        metalness: 0,
        transparent: true,
        opacity: Math.min(.18, Math.max(.06, config?.opacity ?? .12)),
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        // The transparent canvas is composited over the camera video. Reflection may add RGB,
        // but must never make an otherwise-clear lens opaque by adding alpha.
        blendEquationAlpha: THREE.AddEquation,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        depthWrite: false,
        side: THREE.FrontSide,
        envMapIntensity: (config?.reflection ?? 1) * 1.6,
    });
}
export function parseCanonicalObj(text: string): CanonicalModel {
    const positions: number[] = [];
    const indices: number[] = [];
    for (const raw of text.split('\n')) {
        const line = raw.trim();
        if (line.startsWith('v ')) {
            const p = line.split(/\s+/);
            positions.push(Number(p[1]), Number(p[2]), Number(p[3]));
        }
        else if (line.startsWith('f ')) {
            const p = line.split(/\s+/).slice(1).map((x) => Number(x.split('/')[0]) - 1);
            for (let i = 1; i < p.length - 1; i += 1)
                indices.push(p[0], p[i], p[i + 1]);
        }
    }
    if (positions.length / 3 < 400)
        throw new Error('Canonical face model is incomplete.');
    return { positions: new Float32Array(positions), indices: new Uint32Array(indices) };
}
export function matrixFromMediaPipe(data: readonly number[], out = new THREE.Matrix4()) { const e = data; out.fromArray(e); const eps = 1e-4; const row = Math.abs(e[12]) < eps && Math.abs(e[13]) < eps && Math.abs(e[14]) < eps && Math.abs(e[15] - 1) < eps; const col = Math.abs(e[3]) < eps && Math.abs(e[7]) < eps && Math.abs(e[11]) < eps && Math.abs(e[15] - 1) < eps; if (!col && row)
    out.transpose(); return out; }
export function plausiblePose(m: THREE.Matrix4) { const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); if (m.elements.some((n) => !Number.isFinite(n)))
    return false; m.decompose(p, q, s); const scale = (s.x + s.y + s.z) / 3; return scale > .3 && scale < 3 && p.length() > 8 && p.length() < 400; }
class OneEuro {
    private x: number | null = null;
    private dx = 0;
    private t: number | null = null;
    constructor(private readonly min = 1, private readonly beta = 0, private readonly d = 1) { }
    reset() { this.x = null; this.t = null; this.dx = 0; }
    filter(value: number, time: number) { if (this.x === null || this.t === null) {
        this.x = value;
        this.t = time;
        return value;
    } const dt = Math.max(.001, time - this.t); this.t = time; const alpha = (hz: number) => { const tau = 1 / (2 * Math.PI * hz); return 1 / (1 + tau / dt); }; this.dx += alpha(this.d) * ((value - this.x) / dt - this.dx); this.x += alpha(this.min + this.beta * Math.abs(this.dx)) * (value - this.x); return this.x; }
}
export class PoseStabilizer {
    private readonly pos = [new OneEuro(1.2, .08), new OneEuro(1.2, .08), new OneEuro(1.2, .08)];
    private readonly scale = new OneEuro(.4);
    private q: THREE.Quaternion | null = null;
    private qt = 0;
    private last = -Infinity;
    private readonly out = new THREE.Matrix4();
    reset() { this.pos.forEach((f) => f.reset()); this.scale.reset(); this.q = null; this.last = -Infinity; }
    update(input: THREE.Matrix4, now: number) { if (now - this.last > 700)
        this.reset(); this.last = now; const p = new THREE.Vector3(); const q = new THREE.Quaternion(); const s = new THREE.Vector3(); input.decompose(p, q, s); const time = now / 1000; p.set(this.pos[0].filter(p.x, time), this.pos[1].filter(p.y, time), this.pos[2].filter(p.z, time)); const scalar = this.scale.filter((s.x + s.y + s.z) / 3, time); if (!this.q)
        this.q = q.clone();
    else {
        if (this.q.dot(q) < 0)
            q.set(-q.x, -q.y, -q.z, -q.w);
        const dt = Math.max(.001, time - this.qt);
        const angle = 2 * Math.acos(Math.min(1, Math.abs(this.q.dot(q))));
        const alpha = 1 / (1 + (1 / (2 * Math.PI * (1.5 + 2 * angle / dt))) / dt);
        this.q.slerp(q, alpha);
    } this.qt = time; return this.out.compose(p, this.q, new THREE.Vector3(scalar, scalar, scalar)); }
    hold(now: number) { return now - this.last <= 180 ? this.out : null; }
}
const LM = { bridge: 6, glabella: 168, nose: 1, earR: 234, earL: 454, forehead: 10, chin: 152 };
export class Fitting {
    private user = { scale: 1, dyMm: 0, dzMm: 0, tiltDeg: 0 };
    private fit: Required<NonNullable<ProductManifest['fit']>> = { offsetMm: [0, 0, 0], tiltDeg: 8, scale: 1, anchorBlend: .3 };
    private readonly v: (index: number) => THREE.Vector3;
    private readonly forward: number;
    constructor(private readonly canonical: CanonicalModel) { this.v = (i) => new THREE.Vector3().fromArray(canonical.positions, i * 3); const ears = this.v(LM.earR).add(this.v(LM.earL)).multiplyScalar(.5); this.forward = Math.sign(this.v(LM.nose).z - ears.z) || 1; }
    setManifest(manifest: ProductManifest) { this.fit = { offsetMm: manifest.fit?.offsetMm ?? [0, 0, 0], tiltDeg: manifest.fit?.tiltDeg ?? 8, scale: manifest.fit?.scale ?? 1, anchorBlend: manifest.fit?.anchorBlend ?? .3 }; }
    setUser(update: FitInput) { this.user = { ...this.user, ...update }; }
    reset() { this.user = { scale: 1, dyMm: 0, dzMm: 0, tiltDeg: 0 }; }
    compute(face: THREE.Matrix4, out: THREE.Matrix4) { const bridge = this.v(LM.bridge).lerp(this.v(LM.glabella), this.fit.anchorBlend); const offset = this.fit.offsetMm; bridge.add(new THREE.Vector3((offset[0] ?? 0) / 10, ((offset[1] ?? 0) + this.user.dyMm) / 10, ((offset[2] ?? 0) + this.user.dzMm) / 10 * this.forward)); const local = new THREE.Matrix4().makeTranslation(bridge.x, bridge.y, bridge.z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((this.fit.tiltDeg + this.user.tiltDeg) * DEG, this.forward < 0 ? Math.PI : 0, 0, 'YXZ'))).multiply(new THREE.Matrix4().makeScale(this.fit.scale * this.user.scale, this.fit.scale * this.user.scale, this.fit.scale * this.user.scale)); return out.copy(face).multiply(local); }
}
export class ProductAssets {
    private readonly loader: GLTFLoader;
    private readonly cache = new BoundedAssetCache<{
        manifest: ProductManifest;
        model: THREE.Object3D;
    }>(3, ({ model }) => disposeObject3DResources(model));
    private readonly pending = new Map<string, Promise<{ manifest: ProductManifest; model: THREE.Object3D }>>();
    private disposed = false;
    constructor(private readonly renderMode: VtoRenderMode = 'baseline') {
        const draco = new DRACOLoader().setDecoderPath('/virtual-try-on/draco/');
        this.loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
    }
    async load(source: string | ProductManifest) {
        const cacheKey = typeof source === 'string' ? source : `api:${source.id}:${source.asset.file}`;
        const hit = this.cache.get(cacheKey);
        if (hit) return hit;
        const inFlight = this.pending.get(cacheKey);
        if (inFlight) return inFlight;
        const task = this.loadUncached(source).then((entry) => {
            if (this.disposed) {
                disposeObject3DResources(entry.model);
                throw new Error('VTO assets were released before the model finished loading.');
            }
            return this.cache.set(cacheKey, entry);
        }).finally(() => this.pending.delete(cacheKey));
        this.pending.set(cacheKey, task);
        return task;
    }
    setActive(model: THREE.Object3D | null) {
        this.cache.setActive(model ? this.cache.find((entry) => entry.model === model) : null);
    }
    private async loadUncached(source: string | ProductManifest) {
        const manifest = typeof source === 'string'
            ? await fetch(source, { cache: 'no-cache' }).then(async (response) => { if (!response.ok) throw new Error(`Product manifest unavailable (${response.status})`); return response.json() as Promise<ProductManifest>; })
            : source;
        if (!manifest.asset?.file) throw new Error('Product manifest does not reference a GLB asset.');

        const glb = new URL(manifest.asset.file, window.location.href).href;
        const gltf = await this.loader.loadAsync(glb);
        const inner = new THREE.Group();
        inner.add(gltf.scene);
        const origin = manifest.asset.originM ?? [0, 0, 0];
        inner.position.set(-origin[0], -origin[1], -origin[2]);

        const model = new THREE.Group();
        model.add(inner);
        const rotation = manifest.asset.rotationDeg ?? [0, 0, 0];
        model.rotation.set(rotation[0] * DEG, rotation[1] * DEG, rotation[2] * DEG, 'YXZ');
        model.userData.manifest = manifest;
        const lensMeshes = this.applyLensMaterials(gltf.scene, manifest);
        gltf.scene.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;
            node.frustumCulled = false;
            node.renderOrder = this.isLensMesh(node, manifest) ? 2 : 1;
        });
        if (manifest.lens?.reflectionLayer !== false) {
            lensMeshes.forEach((mesh) => this.addLensReflectionLayer(mesh, manifest));
        }

        const entry = { manifest, model };
        return entry;
    }

    private isLensMesh(node: THREE.Mesh, manifest: ProductManifest) {
        const names = manifest.lens?.materialNames ?? [];
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        return materials.some((material) => isLensMaterial(material, names));
    }
    private applyLensMaterials(
        root: THREE.Object3D,
        manifest: ProductManifest
    ): THREE.Mesh[] {
        const config = manifest.lens;
        const names = config?.materialNames ?? [];

        const lensMeshes: THREE.Mesh[] = [];
        root.traverse((node) => {
            if (!(node instanceof THREE.Mesh)) return;

            const original = node.material;
            const materials = Array.isArray(original)
                ? original
                : [original];

            let containsLens = false;
            const converted = materials.map((current) => {
                if (!isLensMaterial(current, names)) return current;
                containsLens = true;
                return createOpticalLensMaterial(current as THREE.MeshPhysicalMaterial, config);
            });

            node.material = Array.isArray(original)
                ? converted
                : converted[0];
            if (containsLens) lensMeshes.push(node);
        });
        return lensMeshes;
    }
    private addLensReflectionLayer(mesh: THREE.Mesh, manifest: ProductManifest) {
        const reflection = createLensReflectionMaterial(manifest.lens);
        const layer = new THREE.Mesh(mesh.geometry, reflection);
        layer.name = '__vto_lens_reflection__';
        layer.renderOrder = 3;
        layer.frustumCulled = false;
        mesh.add(layer);
    }
    dispose() { this.disposed = true; this.cache.clear(); }
}
export class VtoScene {
    private readonly renderer: THREE.WebGLRenderer;
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera(63, 1, 1, 2000);
    private readonly face = new THREE.Group();
    private readonly glasses = new THREE.Group();
    private readonly scale = new THREE.Group();
    private model: THREE.Object3D | null = null;
    private visible = false;
    private environmentLuma = .9;
    private readonly key: THREE.DirectionalLight;
    private readonly renderMode: VtoRenderMode;

    constructor(canvas: HTMLCanvasElement, canonical: CanonicalModel, options: { debugOcclusion?: boolean; renderMode?: VtoRenderMode } = {}) {
        this.renderMode = options.renderMode ?? 'baseline';
        this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
        this.renderer.setClearColor(0, 0);
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = this.renderMode === 'photorealistic' ? .88 : 1;

        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
        pmrem.dispose();
        this.scene.environmentIntensity = this.environmentLuma;
        this.key = new THREE.DirectionalLight(0xffffff, .9);
        this.key.position.set(.3, .8, 1);
        this.scene.add(this.key);

        this.face.matrixAutoUpdate = false;
        this.glasses.matrixAutoUpdate = false;
        this.scale.scale.setScalar(100); // GLB metres -> MediaPipe canonical centimetres.
        this.glasses.add(this.scale);
        this.scene.add(this.face, this.glasses);
        this.initOccluders(canonical, options.debugOcclusion === true);
        this.setVisible(false);
    }

    private initOccluders(canonical: CanonicalModel, debugOcclusion: boolean) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(canonical.positions, 3));
        geometry.setIndex(new THREE.BufferAttribute(canonical.indices, 1));
        const depth = debugOcclusion
            ? new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })
            : new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 });
        const face = new THREE.Mesh(geometry, depth);
        face.renderOrder = -2;
        face.frustumCulled = false;
        this.face.add(face);

        const vertex = (index: number) => new THREE.Vector3().fromArray(canonical.positions, index * 3);
        const earMid = vertex(234).add(vertex(454)).multiplyScalar(.5);
        const nose = vertex(1);
        const forward = Math.sign(nose.z - earMid.z) || 1;
        const width = vertex(234).distanceTo(vertex(454));
        const head = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), depth);
        head.scale.set(width * .54, 12, 11);
        head.position.set(earMid.x, earMid.y, nose.z - forward * 14);
        head.renderOrder = -2;
        head.frustumCulled = false;
        this.face.add(head);
    }
    setVideoSize(w: number, h: number) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
    setVideoLighting(luma: number, warmth: number) {
        if (this.renderMode !== 'photorealistic') return;
        const normalised = THREE.MathUtils.clamp(luma, .08, .9);
        this.renderer.toneMappingExposure = THREE.MathUtils.lerp(this.renderer.toneMappingExposure, .72 + normalised * .42, .08);
        this.key.intensity = THREE.MathUtils.lerp(this.key.intensity, .42 + normalised * .9, .08);
        this.key.color.setRGB(1, THREE.MathUtils.clamp(1 - warmth * .12, .84, 1), THREE.MathUtils.clamp(1 - warmth * .2, .76, 1));
        this.scene.environmentIntensity = THREE.MathUtils.lerp(this.scene.environmentIntensity ?? .9, .6 + normalised * .7, .08);
    }
    resize(w: number, h: number) { this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.renderer.setSize(w, h, false); }
    setModel(model: THREE.Object3D) {
        if (this.model) this.scale.remove(this.model);
        this.model = model;
        this.model.visible = true;
        this.scale.add(model);
        model.updateMatrixWorld(true);
    }
    setPose(face: THREE.Matrix4, glasses: THREE.Matrix4) { this.face.matrix.copy(face); this.face.matrixWorldNeedsUpdate = true; this.glasses.matrix.copy(glasses); this.glasses.matrixWorldNeedsUpdate = true; }
    setVisible(visible: boolean) {
        this.visible = visible;
        this.face.visible = visible;
        this.glasses.visible = visible && !!this.model;
    }
    render() { this.renderer.render(this.scene, this.camera); }
    getPerformance() {
        return { drawCalls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles };
    }
    dispose() { this.renderer.dispose(); this.scene.environment?.dispose(); }
}
