# Virtual Try-On Asset Audit

## Measured assets

`SunglassesKhronos.glb` is the retained rendering reference. Its full bounds are 150.501 × 57.622 × 161.462 mm, it contains eight mesh nodes and 13,396 triangles. Its manifest declares a 150.5 mm frame width.

`valentino.experimental.glb` is retained only as a legacy backup. Its full bounds are 364.568 × 124.719 × 92.915 mm, with nine mesh nodes and 2,710 triangles. Its width is 2.42 times the Khronos reference before any fitting transform is applied, which is the confirmed cause of its oversized webcam appearance.

`valentino.candidate.glb` is an unactivated image-derived candidate. Its `FRAME_FRONT` bounds are 155.000 × 53.000 × 14.680 mm; complete model bounds, including temples, are 242.321 × 56.789 × 150.157 mm. It contains 13 mesh nodes, 5,484 triangles, opaque acetate/gold materials and transparent lens/nose-pad materials. These are estimated, not manufacturer-certified, dimensions.

## Product references and modelling brief

All six catalogue assets are a single 1448 × 1086 three-quarter product photograph. They are useful for a broad silhouette, finish and visible hinge treatment, but are not enough to certify a physically accurate 3D product.

- AURELIO — champagne-gold metal, soft rectangular optical shape, rim wire, adjustable nose pads and slim temples. Need orthographic front, left/right, top and measurements for rim diameter, lens shape and bridge.
- VALENTINO — glossy black acetate, broad geometric rectangular silhouette, keyhole bridge and gold pyramid hinge accents. A first candidate exists; it still needs orthographic front/side/top references, temple cross-section and manufacturer dimensions before activation.
- LORENZO — tortoiseshell acetate, rounded-square frame, twin rivets at the hinges and curved acetate temples. Need close front reference for rim thickness and side/top reference for the bridge and temple taper.
- SERENA — rose-gold metal soft cat-eye, adjustable nose pads and acetate temple tips. Need front reference for the asymmetrical cat-eye profile plus side/top dimensions.
- MARCELLO — brushed silver titanium rectangular frame, adjustable nose pads and fine temples. Need front/side/top references and measured rim/bridge depth to reproduce the brushed construction.
- VITTORIA — espresso acetate oversized sculptural cat-eye with a high swept brow. Need exact front silhouette and side/top references; one three-quarter image cannot establish its asymmetric thickness.

## Production workflow

1. Gather front, left side, right side and top reference images on a neutral background, together with frame width, lens width/height, bridge, temple length and material specification.
2. Build each asset in Blender using metres, bridge-centre origin, +Y up and +Z facing the viewer.
3. Separate `FRAME_FRONT`, `TEMPLES`, `LENSES`, `NOSE_PADS` and `HINGES` so validation and material assignment remain deterministic.
4. Export a binary glTF with transforms applied, named materials and controlled triangle count.
5. Run `npm run validate:vto-assets`, inspect front/side/top/three-quarter preview renders, then perform the manual webcam check before replacing an active manifest.

## Local tool availability

Blender was not found in `/Applications`, `/usr/local/bin` or `/opt/homebrew/bin`. It must be installed locally before Blender Python exports or local preview renders can be run. No application was installed by this work.
