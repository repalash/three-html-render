# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Removed
- **Breaking:** `ThreeHTMLRenderer` and `HtmlOverlayRenderer` (legacy API from 0.1.x, deprecated in 0.2.0). Use `HTMLTexture` + `InteractionManager` / `RaycastInteractionManager` / `InteractionManagerStandalone` instead. The `./renderer` package export is gone. `ThreeHTMLRenderer` also stopped pointer and wheel events on the HTML from reaching the canvas; with `OrbitControls`, do that yourself (see the `three-dragon` demo), or clicks go to the canvas. With several `HTMLTexture`s on one canvas on three.js r184–r187, also set `needsUpdate` from a `paint` listener (see the `webxr-vr` demo): three.js only updates the last one.

### Changed
- The `three-dragon`, `webxr-vr` and `webxr-ar` demos use `HTMLTexture` + `InteractionManager` instead of `ThreeHTMLRenderer`.

## [0.2.1] - 2026-12-02

### Added
- `installHtmlInCanvasPolyfill({animations: false})` (or `window.__HIC_ANIMATIONS__ = false` before the script loads) turns off repainting for CSS animations.

### Fixed
- A canvas child removed with `el.remove()` (or moved elsewhere) instead of `canvas.removeChild()` stayed registered: its `parentNode` kept reporting the canvas, appending it back to the canvas did nothing (three.js re-appends an `HTMLTexture`'s element only when `parentNode !== canvas`), it kept being rasterized, and `uninstallHtmlInCanvasPolyfill()` threw `NotFoundError`. Such children are now forgotten (moving a child into another drawable canvas keeps it registered there), and appending one back right after `el.remove()` re-inserts it.
- CSS animations inside canvas children froze between repaints (e.g. the swinging image in three.js's `*_materials_texture_html` examples paused and jumped). A CSS animation that is the only one on its element is now repainted at up to ~30 fps while it runs and the canvas is rendered; less often when a rasterization takes longer than a frame. Animations starting, ending or resuming inside a child restart the loop. Transitions still jump to their end state, and Web Animations, scroll-driven, `::before`/`::after` and several CSS animations on one element still aren't animated in the texture. In the animation loop, a child whose rasterization fails is retried with a backoff (2–30 s) instead of every frame (other repaint triggers, such as `requestPaint()`, still retry right away).
- A finished CSS animation without `animation-fill-mode: forwards` was drawn at its first keyframe (e.g. a fade-in ended invisible); the snapshot now shows the element's own style.
- Firefox: three.js's `*_materials_texture_html` examples were cut off at the bottom (the button was outside the texture). Attaching a child wrote its computed height inline, freezing it before the image inside had loaded. The live DOM no longer gets `height`/`min-height`/`max-height` written, and the snapshot uses the exact computed heights too, so drawn and hit-tested positions stay aligned; font sizes, line heights, margins, padding and borders are still floored.
- Snapshots are cloned into an inert document, so cloned `<img>`s don't start loads in the page (which delayed its `load` event, indefinitely while an animated child repainted every frame) and custom elements aren't constructed. Failed image fetches are remembered for 10 s and warned about once, instead of refetched on every rasterization.

## [0.2.0] - 2026-12-01

### Added
- Chromium 155+ HTML-in-Canvas API ([WICG #174](https://github.com/WICG/html-in-canvas/issues/174), [#179](https://github.com/WICG/html-in-canvas/issues/179)), as used by three.js's `HTMLTexture` once mrdoob/three.js#34732 lands (expected in r188):
  - `<canvas content="drawable">` activates the polyfill (`layoutsubtree` still works); `HTMLCanvasElement.content` reflects it.
  - `WebGLRenderingContext.texElementSubImage2D(target, level, xoffset, yoffset, element, {sx, sy, swidth, sheight, width, height})`.
  - `GPUQueue.drawElementImageToTexture({source, sourceX, sourceY, sourceWidth, sourceHeight}, {texture, size, …})`.
  - `canvas.getElementImageDefaultSize()`, `updateElementGeometry()`, `clearElementGeometry()` and 1-argument `getElementTransform()`.
  - `drawElementImage()` source-rect overloads and `DrawElementImageOptions`. On `content="drawable"` canvases it returns `undefined` and keeps the element's DOM geometry in sync, unless `preserveElementGeometry` is set.
  - `captureElementImage()` snapshots are accepted wherever the spec takes an `ElementImage`.
- Legacy `copyElementImageToTexture({source}, {destination, width, height})` form (Chromium 150–154).
- `HTMLTexture` — drop-in replacement for `THREE.HTMLTexture`; re-exports the native class on three.js ≥ 0.184, falls back to `captureElementImage` + standard texture upload on older three.js.
- `InteractionManager` — port of `three/addons/interaction/InteractionManager.js` that works with both the native `HTMLTexture` and the fallback.
- `RaycastInteractionManager` — single-element overlay that works on every face of a box and on curved surfaces (raycast UV → translate element under pointer).
- `InteractionManagerStandalone` — matrix3d overlay for raw WebGL / WebGPU / 2D apps (no three.js dependency).
- New package subpath exports for each helper above.
- Landing page (`index.html`) listing every demo with a hero preview of the dragon showcase.
- Demos: `three-html`, `three-html-raycast`, `three-html-webgpu`, `three-html-webgpu-raycast`, `three-html-legacy`, `three-dragon`, `focus-ring`, `webxr-vr`, `webxr-ar`.
- CSS pseudo-class rendering: `:hover`, `:focus`, `:active`, `:focus-visible`, `:focus-within` via class rewriting into the rasterized SVG.
- Baseline hover / active styles for native form controls (adapts to light/dark mode).
- Input caret rendering with blink animation, text-selection highlighting for `<input>` / `<textarea>`, page-level text-selection highlighting.
- Mirror-div measurement for accurate multi-line textarea caret positioning.
- Browser-extension coexistence: a page's own polyfill install cleanly supersedes the extension's.
- Canvas children have fractional vertical dimensions floored when attached, so the live DOM matches the rasterized snapshot (avoids sub-pixel drift between texture and hit-testing). Set `window.__HIC_MUTATE_DOM__ = false` to opt out.

### Changed
- Demos use the Chromium 155+ API (`content="drawable"`, `drawable`, `texElementSubImage2D`, `drawElementImageToTexture`, `updateElementGeometry`) and run natively on Chrome 155+ as well as through the polyfill. Demos on three.js r184–r187 (whose `HTMLTexture` needs the pre-155 API) force the polyfill when the browser lacks that API. The non-AR preview of `webxr-ar` is now interactive.
- `ThreeHTMLRenderer` (deprecated) uploads with `texElementSubImage2D` when available (with `WebGLRenderer`), so it works natively on Chromium 155+ with any three.js version, and positions elements with `updateElementGeometry`. It moves each element into the canvas itself, and the texture it creates is a plain `Texture` (RGBA8, linear filtering, no mipmaps).
- `InteractionManager`, `RaycastInteractionManager` and `InteractionManagerStandalone` position elements with `canvas.updateElementGeometry()` when available, falling back to a CSS transform.
- Package: `three` removed from `devDependencies` (peer dep kept). Demos load three from CDN via `<script type="importmap">`. A `html-importmap-sync` Vite plugin mirrors the map at resolve time for `npm run dev`.
- `HtmlOverlayRendererStandalone` → `InteractionManagerStandalone` (file, class, export path all renamed).
- Bumped `@types/three` to `^0.184.0`.
- `npm run dev` now uses `vite.config.demo.ts` (serves the demo site on port 5173).

### Deprecated
- `ThreeHTMLRenderer` (export `./renderer`) — still compiled into `dist/` but no longer documented. Use `HTMLTexture` + `InteractionManager` (or `RaycastInteractionManager`) instead. Will be removed in a future minor.

### Removed
- `examples/c64/` demo.

### Fixed
- On browsers that natively know `content="drawable"` (Chromium 155+, with the polyfill forced), the polyfill's overlay could end up under the canvas and stop receiving pointer events; it is now kept after its canvas.
- three.js r185–r187 `HTMLTexture` never uploaded with the polyfill (e.g. the threejs.org `*_materials_texture_html` examples in Firefox/Safari): they call the Chromium 150+ `texElementImage2D(target, internalformat, element)` form, which threw "unexpected argument count 3".
- Legacy `texElementImage2D` / `copyElementImageToTexture` no longer throw before the first snapshot (three.js r184–r187 don't catch it, which stopped `WebGPURenderer`'s WebGL fallback from rendering); they request a paint and skip the upload.
- Legacy `texElementImage2D` into immutable storage (three.js r184–r187 `WebGPURenderer` WebGL fallback) copies with `texSubImage2D`, scaled to the allocated size, instead of failing. The polyfill records `texStorage2D` sizes for this.
- Texture flipY on the `texElementImage2D` upload path (was inheriting stray GL state).
- Global regex `lastIndex` bug in the pseudo-class rewriter.
- `selectionchange` listener leak on `document`.
- Missing `fontVariant` and `direction` in text measurement.
- `lineHeight` unitless value incorrectly treated as pixels.
- `focus-ring.html` script-order race (inline non-module script ran before the deferred polyfill-install module script).
- `getElementTransform` / `drawElementImage` treated a `transform-origin` of `0` as unset and pivoted around the element centre.
- Calling `addEventListener` on a canvas right after setting its attribute missed the pointer-event forwarding (raced the async MutationObserver).

## [0.1.0] - 2026-04-10

### Added
- HTML-in-Canvas polyfill (`installHtmlInCanvasPolyfill`).
- Three.js integration via `ThreeHTMLRenderer`.
- DOM-overlay positioning via a single `matrix3d` per element.
- Three-tier texture upload: `HTMLTexture` (latest three.js) › `texElementImage2D` (native Canary) › `captureElementImage` (polyfill).
- Automatic material assignment and `onpaint` / `requestPaint` wiring.
- Event-propagation isolation for OrbitControls compatibility.
- ESM + IIFE builds with TypeScript declarations.
- Examples: WebGL texture, multi-face cube, complex text, pie chart.
