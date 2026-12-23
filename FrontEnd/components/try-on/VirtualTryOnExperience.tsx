'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import * as THREE from 'three';
import { cameraFailure, stopStream, type CameraFailure } from '@/lib/virtual-try-on';
import { getDiscoverableCatalog } from '@/lib/catalog-client';
import { type VtoProduct, vtoProductsFromCatalog } from '@/lib/vto/catalog';
import {
  type CanonicalModel,
  Fitting,
  PoseStabilizer,
  ProductAssets,
  type VtoRenderMode,
  VtoScene,
  matrixFromMediaPipe,
  parseCanonicalObj,
  plausiblePose,
} from '@/lib/vto/engine';
import styles from './VirtualTryOnExperience.module.css';

type State = 'idle' | 'starting' | 'tracking' | 'searching' | 'error';
type ActiveAsset = Readonly<{ filename: string; frameWidthMm: number | null; fittingScale: number }>;
type Runtime = Readonly<{
  scene: VtoScene;
  fitting: Fitting;
  stabilizer: PoseStabilizer;
  assets: ProductAssets;
  canonical: CanonicalModel;
}>;
type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

const fitDefaults = { scale: 1, dyMm: 0, dzMm: 0, tiltDeg: 0 };

export function VirtualTryOnExperience() {
  const t = useTranslations('VirtualTryOn');
  const locale = useLocale();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const requestedProductId = searchParams.get('product');
  const [products, setProducts] = useState<VtoProduct[]>([]);
  const requestedProduct = products.find((product) => product.id === requestedProductId) ?? null;
  const debugOcclusion = process.env.NODE_ENV !== 'production' && searchParams.get('debug') === 'occlusion';
  const renderMode: VtoRenderMode = process.env.NODE_ENV !== 'production' && searchParams.get('renderer') === 'photorealistic' ? 'photorealistic' : 'baseline';

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const viewerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const runtimeRef = useRef<Runtime | null>(null);
  const frameRef = useRef(0);
  const usingVideoFrameCallbackRef = useRef(false);
  const runningRef = useRef(false);
  const lastVideoTimeRef = useRef(-1);
  const lastInferenceTimestampRef = useRef(0);
  const lastTrackingStateRef = useRef<State | null>(null);
  const loadTokenRef = useRef(0);
  const startTokenRef = useRef(0);
  const poseRef = useRef(new THREE.Matrix4());
  const glassesRef = useRef(new THREE.Matrix4());
  const lightingCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastLightingSampleRef = useRef(0);
  const lastInferenceAtRef = useRef(0);
  const performanceRef = useRef({ startedAt: 0, frames: 0, lastPublishedAt: 0 });

  const [state, setState] = useState<State>('idle');
  const [failure, setFailure] = useState<CameraFailure | 'model' | 'webgl' | null>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [fit, setFit] = useState(fitDefaults);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(requestedProduct?.id ?? null);
  const [activeAsset, setActiveAsset] = useState<ActiveAsset | null>(null);
  const [assetError, setAssetError] = useState(false);
  const [performanceMetrics, setPerformanceMetrics] = useState<{ fps: number; drawCalls: number; triangles: number } | null>(null);

  const selectedProduct = products.find((product) => product.id === selectedProductId) ?? null;
  const unavailableProduct = products.length > 0 && requestedProductId !== null && !requestedProduct;

  useEffect(() => {
    const controller = new AbortController();
    getDiscoverableCatalog(locale, {}, 'recommended', 1, undefined, controller.signal).then((result) => {
      const available = vtoProductsFromCatalog(result.data);
      setProducts(available);
      setSelectedProductId((current) => current && available.some((product) => product.id === current) ? current : available[0]?.id ?? null);
    }).catch(() => { if (!controller.signal.aborted) setProducts([]); });
    return () => controller.abort();
  }, [locale]);

  const reportState = useCallback((next: State) => {
    if (lastTrackingStateRef.current === next) return;
    lastTrackingStateRef.current = next;
    setState(next);
  }, []);

  const layoutStage = useCallback((runtime = runtimeRef.current) => {
    const viewer = viewerRef.current;
    const stage = stageRef.current;
    const video = videoRef.current;
    if (!viewer || !stage || !video || !runtime || !video.videoWidth || !video.videoHeight) return;

    const scale = Math.min(viewer.clientWidth / video.videoWidth, viewer.clientHeight / video.videoHeight);
    const width = Math.floor(video.videoWidth * scale);
    const height = Math.floor(video.videoHeight * scale);
    stage.style.width = `${width}px`;
    stage.style.height = `${height}px`;
    stage.classList.toggle(styles.mirrored, facing === 'user');
    runtime.scene.setVideoSize(video.videoWidth, video.videoHeight);
    runtime.scene.resize(width, height);
  }, [facing]);

  const disposeRuntime = useCallback(() => {
    runtimeRef.current?.scene.dispose();
    runtimeRef.current?.assets.dispose();
    runtimeRef.current = null;
  }, []);

  const cancelFrame = useCallback(() => {
    const video = videoRef.current as VideoWithFrameCallback | null;
    if (usingVideoFrameCallbackRef.current && video?.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frameRef.current);
    else cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
    usingVideoFrameCallbackRef.current = false;
  }, []);

  const stop = useCallback(() => {
    startTokenRef.current += 1;
    runningRef.current = false;
    cancelFrame();
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    disposeRuntime();
    setActiveAsset(null);
    setPerformanceMetrics(null);
    reportState('idle');
  }, [cancelFrame, disposeRuntime, reportState]);

  const initialise = useCallback(async (canvas: HTMLCanvasElement, product: VtoProduct) => {
    const response = await fetch('/virtual-try-on/models/canonical_face_model.obj');
    if (!response.ok) throw new Error('Canonical face model unavailable');
    const canonical = parseCanonicalObj(await response.text());
    const scene = new VtoScene(canvas, canonical, { debugOcclusion, renderMode });
    const assets = new ProductAssets(renderMode);
    try {
      const { manifest, model } = await assets.load(product.manifest);
      const fitting = new Fitting(canonical);
      fitting.setManifest(manifest);
      fitting.setUser(fitDefaults);
      scene.setModel(model);
      assets.setActive(model);
      return { scene, fitting, stabilizer: new PoseStabilizer(), assets, canonical } satisfies Runtime;
    } catch (error) {
      scene.dispose();
      assets.dispose();
      throw error;
    }
  }, [debugOcclusion, renderMode]);

  const describeAsset = useCallback((manifest: { asset: { file: string }; frame?: { measuredFrontWidthMm?: number; declaredFrontWidthMm?: number; estimatedWidthMm?: number; widthMm?: number }; fit?: { scale?: number } }) => {
    setActiveAsset({
      filename: manifest.asset.file,
      frameWidthMm: manifest.frame?.measuredFrontWidthMm ?? manifest.frame?.declaredFrontWidthMm ?? manifest.frame?.widthMm ?? manifest.frame?.estimatedWidthMm ?? null,
      fittingScale: manifest.fit?.scale ?? 1,
    });
  }, []);

  const selectProduct = useCallback(async (id: string, syncUrl = true) => {
    const product = products.find((item) => item.id === id);
    const runtime = runtimeRef.current;
    if (!product) return;
    if (!runtime) {
      setSelectedProductId(product.id);
      if (syncUrl) router.replace(`${pathname}?product=${encodeURIComponent(product.id)}`, { scroll: false });
      return;
    }

    const token = ++loadTokenRef.current;
    try {
      const { manifest, model } = await runtime.assets.load(product.manifest);
      if (token !== loadTokenRef.current || runtimeRef.current !== runtime) return;
      runtime.fitting.reset();
      runtime.fitting.setUser(fitDefaults);
      setFit(fitDefaults);
      runtime.scene.setModel(model);
      runtime.assets.setActive(model);
      runtime.fitting.setManifest(manifest);
      runtime.fitting.setUser(fitDefaults);
      setSelectedProductId(product.id);
      setAssetError(false);
      describeAsset(manifest);
      if (syncUrl) router.replace(`${pathname}?product=${encodeURIComponent(product.id)}`, { scroll: false });
    } catch {
      if (token !== loadTokenRef.current || runtimeRef.current !== runtime) return;
      setAssetError(true);
    }
  }, [describeAsset, pathname, products, router]);

  const setRendererExperiment = useCallback((mode: VtoRenderMode) => {
    stop();
    const params = new URLSearchParams(searchParams.toString());
    if (mode === 'baseline') params.delete('renderer'); else params.set('renderer', 'photorealistic');
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, router, searchParams, stop]);

  useEffect(() => {
    if (!requestedProduct || requestedProduct.id === selectedProductId) return;
    const frame = requestAnimationFrame(() => void selectProduct(requestedProduct.id, false));
    return () => cancelAnimationFrame(frame);
  }, [requestedProduct, selectedProductId, selectProduct]);

  const start = useCallback(async (requestedFacing = facing) => {
    const product = products.find((item) => item.id === selectedProductId);
    if (!product || unavailableProduct) return;
    if (runningRef.current || streamRef.current || runtimeRef.current) stop();
    const startToken = ++startTokenRef.current;
    if (!window.isSecureContext) {
      setFailure('insecure');
      reportState('error');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setFailure('unsupported');
      reportState('error');
      return;
    }

    reportState('starting');
    setFailure(null);
    setAssetError(false);
    let acquiredStream: MediaStream | null = null;
    let createdRuntime: Runtime | null = null;
    let createdLandmarker: FaceLandmarker | null = null;
    const discardAttempt = () => {
      const landmarker = createdLandmarker;
      landmarker?.close();
      createdLandmarker = null;
      if (landmarkerRef.current === landmarker) landmarkerRef.current = null;
      if (createdRuntime && runtimeRef.current !== createdRuntime) {
        createdRuntime.scene.dispose();
        createdRuntime.assets.dispose();
      }
      createdRuntime = null;
      if (acquiredStream) stopStream(acquiredStream);
      if (streamRef.current === acquiredStream) streamRef.current = null;
      if (videoRef.current?.srcObject === acquiredStream) videoRef.current.srcObject = null;
      acquiredStream = null;
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: requestedFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 60 },
        },
      });
      acquiredStream = stream;
      if (startToken !== startTokenRef.current) {
        discardAttempt();
        return;
      }
      streamRef.current = stream;
      setFacing(requestedFacing);

      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) throw new Error('Preview surface unavailable');
      video.srcObject = stream;
      await video.play();
      if (!video.videoWidth) await new Promise<void>((resolve) => video.addEventListener('loadedmetadata', () => resolve(), { once: true }));

      disposeRuntime();
      const [runtime, vision] = await Promise.all([initialise(canvas, product), import('@mediapipe/tasks-vision')]);
      createdRuntime = runtime;
      if (startToken !== startTokenRef.current) {
        discardAttempt();
        return;
      }
      runtimeRef.current = runtime;
      const { manifest } = await runtime.assets.load(product.manifest);
      describeAsset(manifest);
      layoutStage(runtime);

      const files = await vision.FilesetResolver.forVisionTasks('/mediapipe/wasm');
      const createLandmarker = (delegate: 'GPU' | 'CPU') => vision.FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: '/models/face_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: .5,
        minFacePresenceConfidence: .5,
        minTrackingConfidence: .5,
        outputFacialTransformationMatrixes: true,
      });
      try {
        createdLandmarker = await createLandmarker('GPU');
      } catch {
        createdLandmarker = await createLandmarker('CPU');
      }
      if (startToken !== startTokenRef.current) {
        discardAttempt();
        return;
      }
      landmarkerRef.current = createdLandmarker;

      lastVideoTimeRef.current = -1;
      lastInferenceTimestampRef.current = 0;
      lastInferenceAtRef.current = 0;
      runtime.stabilizer.reset();
      performanceRef.current = { startedAt: performance.now(), frames: 0, lastPublishedAt: performance.now() };
      runningRef.current = true;

      const tick = () => {
        schedule();
        const currentVideo = videoRef.current;
        const currentRuntime = runtimeRef.current;
        const landmarker = landmarkerRef.current;
        if (!currentVideo || !currentRuntime || !landmarker || currentVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
        if (currentVideo.currentTime === lastVideoTimeRef.current) return;
        lastVideoTimeRef.current = currentVideo.currentTime;

        const timestamp = Math.max(performance.now(), lastInferenceTimestampRef.current + 1);
        lastInferenceTimestampRef.current = timestamp;
        if (timestamp - lastInferenceAtRef.current < 1000 / 30) {
          currentRuntime.scene.render();
          return;
        }
        lastInferenceAtRef.current = timestamp;
        const result = landmarker.detectForVideo(currentVideo, timestamp);
        if (renderMode === 'photorealistic' && timestamp - lastLightingSampleRef.current > 240) {
          const sample = lightingCanvasRef.current ?? document.createElement('canvas'); lightingCanvasRef.current = sample; sample.width = 16; sample.height = 9;
          const context = sample.getContext('2d', { willReadFrequently: true });
          if (context) { context.drawImage(currentVideo, 0, 0, 16, 9); const pixels = context.getImageData(0, 0, 16, 9).data; let luma = 0; let warmth = 0; for (let i = 0; i < pixels.length; i += 4) { luma += (.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 255; warmth += (pixels[i] - pixels[i + 2]) / 255; } currentRuntime.scene.setVideoLighting(luma / 144, warmth / 144); lastLightingSampleRef.current = timestamp; }
        }
        const raw = result.facialTransformationMatrixes[0]?.data;
        const face = raw ? matrixFromMediaPipe(raw, poseRef.current) : null;
        const stable = face && plausiblePose(face)
          ? currentRuntime.stabilizer.update(face, timestamp)
          : currentRuntime.stabilizer.hold(timestamp);

        if (stable) {
          currentRuntime.fitting.compute(stable, glassesRef.current);
          currentRuntime.scene.setPose(stable, glassesRef.current);
          currentRuntime.scene.setVisible(true);
          reportState('tracking');
        } else {
          currentRuntime.scene.setVisible(false);
          reportState('searching');
        }
        currentRuntime.scene.render();
        const meter = performanceRef.current; meter.frames += 1;
        if (timestamp - meter.lastPublishedAt >= 1000) { const stats = currentRuntime.scene.getPerformance(); setPerformanceMetrics({ fps: Math.round(meter.frames * 1000 / (timestamp - meter.lastPublishedAt)), ...stats }); meter.frames = 0; meter.lastPublishedAt = timestamp; }
      };

      const schedule = () => {
        if (!runningRef.current) return;
        const target = videoRef.current as VideoWithFrameCallback | null;
        if (target?.requestVideoFrameCallback) {
          usingVideoFrameCallbackRef.current = true;
          frameRef.current = target.requestVideoFrameCallback(tick);
        } else {
          usingVideoFrameCallbackRef.current = false;
          frameRef.current = requestAnimationFrame(tick);
        }
      };

      stream.getVideoTracks().forEach((track) => track.addEventListener('ended', () => {
        stop();
        setFailure('interrupted');
        reportState('error');
      }, { once: true }));
      schedule();
    } catch (error) {
      if (startToken !== startTokenRef.current) {
        discardAttempt();
        return;
      }
      discardAttempt();
      disposeRuntime();
      setFailure(cameraFailure(error) === 'unknown' ? 'model' : cameraFailure(error));
      reportState('error');
    }
  }, [describeAsset, disposeRuntime, facing, initialise, layoutStage, products, renderMode, reportState, selectedProductId, stop, unavailableProduct]);

  const updateFit = (key: keyof typeof fitDefaults, value: number) => {
    const next = { ...fit, [key]: value };
    setFit(next);
    runtimeRef.current?.fitting.setUser(next);
  };

  const resetFit = () => {
    setFit(fitDefaults);
    runtimeRef.current?.fitting.reset();
    runtimeRef.current?.fitting.setUser(fitDefaults);
  };

  const capture = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;
    const output = Object.assign(document.createElement('canvas'), { width: video.videoWidth, height: video.videoHeight });
    const context = output.getContext('2d');
    if (!context) return;
    if (facing === 'user') {
      context.translate(output.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0, output.width, output.height);
    context.drawImage(canvas, 0, 0, output.width, output.height);
    output.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `vybern-${selectedProductId ?? 'try-on'}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    }, 'image/png');
  };

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    const observer = new ResizeObserver(() => layoutStage());
    observer.observe(viewer);
    return () => observer.disconnect();
  }, [layoutStage]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
      setFailure('webgl');
      reportState('error');
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    return () => canvas.removeEventListener('webglcontextlost', onContextLost);
  }, [reportState, stop]);

  useEffect(() => {
    const onVisibilityChange = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      stop();
      disposeRuntime();
    };
  }, [disposeRuntime, stop]);

  const active = state === 'tracking' || state === 'searching';
  const errorMessage = failure ? t(`errors.${failure}`) : null;

  return (
    <main className={styles.page} dir={locale === 'fa' ? 'rtl' : 'ltr'}>
      <section className={styles.experience}>
        <header className={styles.intro}>
          <p>{t('eyebrow')}</p><h1>{t('title')}</h1><span>{t('description')}</span>
        </header>
        {!unavailableProduct && <div className={styles.productSelector} aria-label={t('productSelector')}>
          {products.map((product) => <button aria-pressed={selectedProductId === product.id} key={product.id} onClick={() => void selectProduct(product.id)} type="button">{product.name}</button>)}
        </div>}
        {unavailableProduct ? <div className={styles.assetUnavailable} role="status">
          <strong>{t('assetUnavailableTitle')}</strong><p>{t('assetUnavailableDescription')}</p>
        </div> : <div className={styles.viewer} ref={viewerRef}>
          <div className={styles.stage} ref={stageRef}>
            <video ref={videoRef} className={styles.video} autoPlay muted playsInline />
            <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
          </div>
          <div className={styles.status} data-state={state}>{t(`status.${state}`)}</div>
          {!active && <div className={styles.permission}>
            <strong>{state === 'error' ? t('cameraUnavailable') : t('privacyTitle')}</strong>
            <p>{state === 'error' ? errorMessage : t('privacy')}</p>
            <button onClick={() => void start()} type="button">{state === 'error' ? t('retry') : t('startCamera')}</button>
          </div>}
        {assetError && <p className={styles.assetError} role="alert">{t('errors.asset')}</p>}
        </div>}
        {!unavailableProduct && selectedProduct && <p className={styles.notice}>{selectedProduct.name}</p>}
        {process.env.NODE_ENV !== 'production' && <p className={styles.developmentAsset}>Renderer experiment: {renderMode}. Switch with <code>?renderer=photorealistic</code>.</p>}
        {process.env.NODE_ENV !== 'production' && <div className={styles.productSelector} aria-label="Renderer experiment controls">
          <button aria-pressed={renderMode === 'baseline'} onClick={() => setRendererExperiment('baseline')} type="button">Baseline</button>
          <button aria-pressed={renderMode === 'photorealistic'} onClick={() => setRendererExperiment('photorealistic')} type="button">Photorealistic</button>
          {performanceMetrics && <span>{performanceMetrics.fps} FPS · {performanceMetrics.drawCalls} calls · {performanceMetrics.triangles} triangles</span>}
        </div>}
        {process.env.NODE_ENV !== 'production' && activeAsset && <p className={styles.developmentAsset}>
          {t('developmentAsset', { file: activeAsset.filename, width: activeAsset.frameWidthMm ?? '—', scale: activeAsset.fittingScale.toFixed(2) })}
        </p>}
        {!unavailableProduct && <div className={styles.fitControls}>
          <label>{t('fit.size')} <input aria-label={t('fit.size')} min=".7" max="1.15" onChange={(event) => updateFit('scale', Number(event.target.value))} step=".01" type="range" value={fit.scale} /></label>
          <label>{t('fit.height')} <input aria-label={t('fit.height')} min="-12" max="12" onChange={(event) => updateFit('dyMm', Number(event.target.value))} step="1" type="range" value={fit.dyMm} /></label>
          <label>{t('fit.distance')} <input aria-label={t('fit.distance')} min="-12" max="12" onChange={(event) => updateFit('dzMm', Number(event.target.value))} step="1" type="range" value={fit.dzMm} /></label>
          <label>{t('fit.tilt')} <input aria-label={t('fit.tilt')} min="-15" max="15" onChange={(event) => updateFit('tiltDeg', Number(event.target.value))} step="1" type="range" value={fit.tiltDeg} /></label>
          <button onClick={resetFit} type="button">{t('fit.reset')}</button>
        </div>}
        {!unavailableProduct && <footer className={styles.controls}>
          {active ? <><button onClick={capture} type="button">{t('capture')}</button><button onClick={() => void start(facing === 'user' ? 'environment' : 'user')} type="button">{t('switchCamera')}</button><button onClick={stop} type="button">{t('stopCamera')}</button></> : <button onClick={() => void start()} type="button">{t('startCamera')}</button>}
        </footer>}
      </section>
    </main>
  );
}
