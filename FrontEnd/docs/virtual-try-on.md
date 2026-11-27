# Virtual Try-On architecture

## Milestone 1–2 implementation

The feature starts only after an explicit camera action. `getUserMedia()` requests a front-facing camera at a capped 1280×720 / 30 FPS target. All tracks are stopped when the user stops the feature, the page unmounts, a track ends, or the document becomes hidden. No image frame, landmark, pose value, or biometric data is sent to VYBERN services.

Face tracking uses the locally served, version-pinned `@mediapipe/tasks-vision@1.2.3` WASM runtime and official Face Landmarker model. It runs in `VIDEO` mode with one face and requests the facial transformation matrix. Inference is performed only for new decoded video frames. The render loop does not use React state for pose updates.

The renderer is direct Three.js rather than React Three Fiber: it owns one transparent WebGL canvas, disposes it on exit, and creates no React render work per frame. Rotation is derived from MediaPipe's canonical-face transformation matrix; position and scale are derived from face landmarks so the model follows the actual camera framing. A timestamp-aware exponential position interpolation and quaternion slerp reduce jitter without a fixed visual delay.

## Asset status

There are currently no production GLB/glTF frame assets or product fitting metadata in this repository. The UI deliberately labels the procedural Three.js frame as a development sample. It must not be represented as a catalogue product or sent to checkout.

For every production frame, provide a GLB and metadata including: asset path, canonical model origin, rotation/position offset, scale correction, frame/lens/bridge measurements, and calibration test evidence. Only then should it receive an AR-ready label.

## Known limitations and next milestones

The first real renderer establishes camera lifecycle, local landmark inference, 3D head rotation, scale, smoothing, and recovery. It does not yet include a face-depth occlusion mesh, product GLB loading, calibrated product switching, or device performance telemetry. Monocular video cannot guarantee true physical fit or perfect temple occlusion.

Before a production launch, validate manually on Chrome desktop, Safari desktop, Chrome Android, and Safari iPhone: permission denied, device disconnect, head yaw/pitch/roll, distance change, low light, partial occlusion, loss/recovery, orientation rotation, and WebGL context loss.

## Primary references

- Google: [Face Landmarker for Web](https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker)
- Google: [MediaPipe Tasks Vision package](https://www.npmjs.com/package/@mediapipe/tasks-vision)
- MDN: [getUserMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- Three.js: [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer)
- Three.js: [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)
