'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { disposeObject3DResources } from '@/lib/vto/engine';
import styles from './VtoAssetReview.module.css';

const views = { front: [0, 0, 0.34], threeQuarter: [0.19, 0.08, 0.29], side: [0.34, 0, 0], top: [0, 0.34, 0.02] } as const;
type ReviewProduct = Readonly<{ id: string; name: string; image: string; manifest: string }>;
const reviewProducts: readonly ReviewProduct[] = [
  { id: 'demo:vittoria:blender-candidate', name: 'VITTORIA · BLENDER CANDIDATE', image: '/images/demo-products/vittoria.webp', manifest: '/virtual-try-on/products/demo-vittoria/product.blender-candidate.json' },
];

export function VtoAssetReview() {
  const products = reviewProducts;
  const [product, setProduct] = useState<ReviewProduct>(products[0]);
  const [view, setView] = useState<keyof typeof views>('threeQuarter');
  const [details, setDetails] = useState<{ file: string; width: string; status: string }>({ file: '—', width: '—', status: 'experimental' });
  const canvas = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls } | null>(null);

  useEffect(() => {
    const target = canvas.current; if (!target) return;
    const renderer = new THREE.WebGLRenderer({ canvas: target, antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(640, 440, false); renderer.setClearColor('#eee5db');
    const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(35, 640 / 440, .01, 5); const controls = new OrbitControls(camera, target); controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xfff5e8, 0x3b2a20, 2)); const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(.4, .7, 1); scene.add(key);
    const root = new THREE.Group(); scene.add(root); const loader = new GLTFLoader(); let live = true;
    (async () => { const manifest = await fetch(product.manifest).then((r) => r.json()); const url = new URL(manifest.asset.file, new URL(product.manifest, window.location.href)).href; const gltf = await loader.loadAsync(url); if (!live) { disposeObject3DResources(gltf.scene); return; } root.add(gltf.scene); const box = new THREE.Box3().setFromObject(gltf.scene); const centre = box.getCenter(new THREE.Vector3()); gltf.scene.position.sub(centre); const size = box.getSize(new THREE.Vector3()); controls.target.set(0, 0, 0); setDetails({ file: manifest.asset.file, width: `${Math.round(size.x * 1000)} mm`, status: manifest.status ?? 'experimental' }); })().catch(() => setDetails({ file: 'load failed', width: '—', status: 'error' }));
    sceneRef.current = { camera, controls }; let raf = 0; const draw = () => { controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(draw); }; draw();
    return () => { live = false; cancelAnimationFrame(raf); controls.dispose(); disposeObject3DResources(root); renderer.dispose(); sceneRef.current = null; };
  }, [product]);
  useEffect(() => { const runtime = sceneRef.current; if (!runtime) return; runtime.camera.position.fromArray(views[view]); runtime.camera.lookAt(0, 0, 0); runtime.controls.update(); }, [view, product]);
  if (process.env.NODE_ENV === 'production') return null;
  return <main className={styles.page}><h1>VTO asset review</h1><div className={styles.products}>{products.map((item) => <button key={item.id} aria-pressed={item.id === product.id} onClick={() => setProduct(item)}>{item.name}</button>)}</div><div className={styles.grid}><div>{product.image && <Image src={product.image} alt={`${product.name} catalogue reference`} width={724} height={543} />}</div><div><canvas ref={canvas} className={styles.canvas} /><div className={styles.views}>{(Object.keys(views) as (keyof typeof views)[]).map((item) => <button key={item} onClick={() => setView(item)}>{item}</button>)}</div><p>{details.file} · {details.width} · {details.status}</p></div></div></main>;
}
