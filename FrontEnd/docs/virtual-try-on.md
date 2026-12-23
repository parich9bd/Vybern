# Virtual Try-On architecture

## Current implementation

VTO starts only after an explicit customer action. It requests video only (no audio), prefers the front camera at an ideal 1280×720 and caps inference at 30 FPS. The page rejects non-secure contexts, identifies unsupported camera APIs, and presents distinct recovery states for permission denial, unavailable hardware, busy cameras, interrupted streams, model loading and WebGL loss.

The client loads the locally served, version-pinned `@mediapipe/tasks-vision@1.2.3` WebAssembly runtime and Face Landmarker model. It uses `VIDEO` mode, one face and MediaPipe's facial transformation matrix. That matrix supplies the canonical-face pose used for position, orientation and scale; it does **not** currently fit from individual landmark coordinates.

Three.js owns a transparent canvas above the DOM video. A canonical face mesh and head proxy write depth for conservative face occlusion. `Fitting` anchors each GLB around the bridge/glabella region, applies that product's calibration offset, tilt and scale, then applies optional customer fit controls. One Euro position/scale filtering, quaternion smoothing and a short hold window reduce tracking jitter without React renders per video frame.

The renderer has a GPU MediaPipe attempt with CPU fallback, video-frame callback scheduling where available, a DPR cap of two, a 30 FPS inference cap and a bounded three-entry GLB cache. The active scene model is never evicted. Cached geometry, materials and textures are disposed on eviction or exit; pending loads that finish after teardown are disposed rather than retained.

Camera tracks, callbacks, MediaPipe, Three.js and product assets are released when customers stop VTO, a track ends, the tab is hidden, the component unmounts or WebGL context is lost. A context loss surfaces an actionable error and can be retried cleanly.

## Privacy and capture

Camera frames, facial matrices and fit values are processed locally in the browser. The implementation does not post webcam frames, facial data or captures to VYBERN services. Capture composes the local video and WebGL canvas and creates a local PNG download. Catalogue requests contain ordinary product data only.

## Asset contract and status

Only local GLB paths under `/virtual-try-on/products/` are accepted by the backend and frontend adapter. A VTO product needs a local GLB, complete positive frame dimensions and finite calibration vectors before it is selectable.

The six enabled VYBERN assets are **experimental development reconstructions**. Their current geometry originates from one authorised three-quarter catalogue image and uses measured exported front widths with otherwise estimated dimensions. They are not manufacturer-certified or production-fit claims. EN, FA and DE copy must keep that limitation clear. Product metadata is currently product-level; it is suitable only for variants with the same physical geometry.

For production approval, each SKU requires rights-cleared orthographic references, physical measurements, a calibrated metre-scale GLB, per-SKU on-face acceptance evidence and mobile validation. Historical asset-audit material is retained in the external local archive and is not part of the deployable repository.

## Validation

Automated tests cover catalogue eligibility, material compositing, cache ownership/disposal and camera-error classification. `npm run validate:vto-assets` verifies GLB structure, finite positions, dimensions, uniqueness and active-asset width ranges. These checks do not establish physical fit.

Before release, manually test Chrome desktop, Safari desktop, Chrome Android and Safari iPhone for permission denial, camera disconnect, rapid start/stop, product switching, yaw/pitch/roll, low light, partial occlusion, orientation rotation, tab visibility, WebGL context loss, FPS and thermal behaviour.
