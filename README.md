# three-html-render

**Live, interactive HTML inside WebGL, WebGPU and 2D canvases, in every browser, today.**

A polyfill for the [WICG HTML-in-Canvas](https://github.com/WICG/html-in-canvas) API, plus small three.js helpers. Write against the standard API now; when a browser ships it natively, the polyfill steps aside.

[![npm version](https://img.shields.io/npm/v/three-html-render)](https://www.npmjs.com/package/three-html-render)
[![bundle size](https://img.shields.io/bundlephobia/minzip/three-html-render)](https://bundlephobia.com/package/three-html-render)
[![license](https://img.shields.io/github/license/repalash/three-html-render)](./LICENSE)
[![Part of threepipe](https://img.shields.io/badge/part%20of-threepipe-blue)](https://github.com/repalash/threepipe)
[![Part of kite3d](https://img.shields.io/badge/part%20of-kite3d-blue)](https://kite3d.dev)

<p align="center">
  <a href="https://repalash.com/three-html-render/examples/three-dragon.html">
    <img src="docs/images/hero-dragon.webp" alt="A glass dragon rendered with three.js in front of a scrollable HTML page that is drawn into the WebGL scene" width="760">
  </a>
  <br>
  <sub>Scrollable, clickable HTML behind a transmissive glass dragon. <a href="https://repalash.com/three-html-render/examples/three-dragon.html">Open the live demo</a></sub>
</p>

<p align="center">
  <a href="https://repalash.com/three-html-render/"><b>Live demos</b></a> ·
  <a href="./docs/api.md">API</a> ·
  <a href="./docs/three.md">three.js guide</a> ·
  <a href="./docs/performance.md">Performance</a> ·
  <a href="./docs/how-it-works.md">How it works</a>
</p>

## Why a polyfill

HTML-in-Canvas lets a `<canvas>` draw its own DOM children: real text layout, CSS, forms, focus, accessibility and hit testing, inside a WebGL, WebGPU or 2D scene. three.js builds its `HTMLTexture` on it (r184+).

Chrome [ships it from version 157](https://chromestatus.com/feature/5172548013916160). Safari, Firefox and older Chrome versions don't have it, so code written for it renders nothing there.

This package fills that gap:

- **Runs everywhere.** Implements the API in Safari, Firefox, iOS and older Chrome, Edge and Android browsers, by rasterising the canvas children through SVG `foreignObject`.
- **Standard API, no lock-in.** You call `requestPaint()`, `drawElementImage()`, `texElementSubImage2D()` and friends exactly as specified. Once browsers ship the API, drop the polyfill and keep your code.
- **Native when available.** If the browser has the API, `installHtmlInCanvasPolyfill()` does nothing and the browser's own fast path runs.
- **Current and legacy API.** The Chromium 155+ API (`content="drawable"`, `texElementSubImage2D`, `drawElementImageToTexture`, `updateElementGeometry`, …) and the earlier `layoutsubtree` API used by three.js r184–r187.

## Quick start

Add one script tag before your own code. It installs the polyfill straight away:

```html
<script src="https://cdn.jsdelivr.net/npm/three-html-render/dist/polyfill.js"></script>
```

or install it from npm and call it once:

```bash
npm install three-html-render
```

```js
import { installHtmlInCanvasPolyfill } from 'three-html-render/polyfill'
installHtmlInCanvasPolyfill()
```

Then use the standard API. A 2D canvas:

```html
<canvas id="c" content="drawable">
  <div id="card" drawable style="width:400px;height:300px">
    <h1>Hello from HTML</h1>
    <button>Click me</button>
  </div>
</canvas>

<script type="module">
  const canvas = document.getElementById('c')
  const ctx = canvas.getContext('2d')
  canvas.onpaint = () => ctx.drawElementImage(document.getElementById('card'), 0, 0)
  canvas.requestPaint()
</script>
```

With three.js, put the HTML in the renderer's canvas and use it as a texture. `InteractionManager` keeps the DOM element over the mesh, so clicks, typing and hover go to the real HTML:

```js
import { installHtmlInCanvasPolyfill } from 'three-html-render/polyfill'
import { HTMLTexture } from 'three-html-render/html-texture'                 // three's own class on r184+
import { InteractionManager } from 'three-html-render/interaction-manager'

installHtmlInCanvasPolyfill({ force: true })   // three.js r187 and older don't support Chrome 157's native API yet

mesh.material.map = new HTMLTexture(document.getElementById('card'))

const interactions = new InteractionManager()
interactions.connect(renderer, camera)
interactions.add(mesh)
// in the render loop: interactions.update()
```

The [three.js guide](./docs/three.md) covers the full setup, raycast interaction on every face of a mesh, renderers without three.js, and the polyfill check that three.js r184–r187 need on newer Chrome.

## Examples

<table>
  <tr>
    <td width="33%"><a href="https://repalash.com/three-html-render/examples/three-html-webgpu.html"><img src="docs/images/three-cube.webp" alt="An HTML page with text, an image and a form wrapped around a rounded 3D cube"></a><br><b>three-html</b>: three.js <code>HTMLTexture</code> on WebGL and WebGPU</td>
    <td width="33%"><a href="https://repalash.com/three-html-render/examples/three-html-raycast.html"><img src="docs/images/raycast.webp" alt="An HTML panel on a 3D box with an input field and button"></a><br><b>raycast</b>: every face clickable, works with OrbitControls</td>
    <td width="33%"><a href="https://repalash.com/three-html-render/examples/focus-ring.html"><img src="docs/images/focus-ring.webp" alt="A dark sign-up form whose focused input has a glowing orange WebGL focus ring"></a><br><b>focus-ring</b>: a WebGL shader glowing around the focused input</td>
  </tr>
  <tr>
    <td><a href="https://repalash.com/three-html-render/examples/webgpu-jelly-slider/index.html"><img src="docs/images/jelly-slider.webp" alt="A glossy jelly-like slider rendered with WebGPU, with an HTML readout inside"></a><br><b>jelly-slider</b>: WebGPU with <code>drawElementImageToTexture</code></td>
    <td><a href="https://repalash.com/three-html-render/examples/webGL-text-input.html"><img src="docs/images/webgl-cube.webp" alt="A spinning cube with an HTML form on each face, rendered with raw WebGL"></a><br><b>webGL-text-input</b>: raw WebGL, a form on each face</td>
    <td><a href="https://repalash.com/three-html-render/examples/complex-text.html"><img src="docs/images/complex-text.webp" alt="Rotated HTML text with bold, RTL, vertical writing, an image and inline SVG drawn into a 2D canvas"></a><br><b>complex-text</b>: RTL, vertical text, images and SVG in 2D</td>
  </tr>
</table>

Also: WebXR VR and AR panels, three.js 0.164 through the fallback texture, a 2D form with caret and selection, a CSS pie chart, and a [benchmark](https://repalash.com/three-html-render/examples/benchmark.html). [All examples →](./docs/examples.md)

## Features

- **Interactive.** `:hover`, `:focus`, `:active`, `:focus-visible` and `:focus-within` render on 3D surfaces; input carets, text selection and page-level selection show up in the texture.
- **Animated.** CSS keyframe animations (spinners, pulses, gradient shifts) play in the texture at up to ~30 fps. Transitions show their end state.
- **Every renderer.** 2D canvas, raw WebGL / WebGL2, WebGPU, and three.js (`WebGLRenderer` and `WebGPURenderer`).
- **three.js helpers.** A drop-in `HTMLTexture` (re-exports three's class on r184+, falls back on three 0.150–0.183) and three interaction managers: per-face `matrix3d`, raycast for any surface, and a standalone one without three.js. See the [three.js guide](./docs/three.md).
- **Browser extension.** Chrome and Safari extensions that polyfill any page ([extension/README.md](./extension/README.md)).

## Browser support

| Browser | HTML-in-Canvas | Notes |
|---|---|---|
| Chrome 157+ (desktop and Android) | Native | The polyfill steps aside. Add `?polyfillHIC` to the URL (or pass `force: true`) to use the polyfill anyway. three.js r184–r187 [need it forced](./docs/three.md#threejs-r184r187-on-newer-chrome). |
| Older Chrome, and other Chromium browsers without the API | Polyfill | |
| Safari, iOS Safari | Polyfill | |
| Firefox | Polyfill | Native checkboxes, radio buttons and range slider tracks don't appear in the texture (they still work). |

Checked with Chrome 160 (native and polyfill), Chrome 156 (polyfill, macOS GPU), WebKit 27, and Firefox 157 (2D canvas only). The polyfill needs SVG `foreignObject` rendering, which all current browsers have.

Rendering through `foreignObject` has a few limits, such as CSS transitions, textarea scroll, `contenteditable` carets and `:visited`. See [Known limitations](./docs/how-it-works.md#known-limitations).

## Performance

With either implementation, static HTML costs nothing after the first paint: the texture is an ordinary texture until the HTML changes. The difference is in updates. Native Chrome paints a change in the same frame. The polyfill serialises the element, rasterises it as an SVG image and delivers it a frame or more later.

| | Simple card (8 elements, 360 × 240) | Complex dashboard (1,148 elements, 1024 × 1024) |
|---|---|---|
| Static HTML, camera moving | 60 fps | 60 fps |
| Content changing every frame | 60 updates/s | 50 updates/s |
| `requestPaint()` every frame, nothing changed | 60 fps | 60 fps |
| DOM change → texture, polyfill | 19 ms | 35 ms |
| DOM change → texture, native | < 1 ms (same frame) | ~1 ms (same frame) |

<sub>0.2.1 at 2× pixel ratio. Everything except the native row: the polyfill on an Apple M4 Pro, Chrome 156. Native row: Chrome 160 with software rendering; native hasn't been measured on a GPU yet.</sub>

Side by side in Chrome 160 with software rendering, both updated the complex dashboard about 12 times a second. With nothing changed, the polyfill skipped the work (37 fps) while native Chrome repainted every time (13 fps).

In practice, the polyfill is fast enough for forms, menus, dashboards and HUDs. For large HTML that changes every frame, or text that has to follow the pointer exactly, expect the polyfill to lag. [Method, full results and tips →](./docs/performance.md)

## Documentation

| | |
|---|---|
| [API reference](./docs/api.md) | Package exports, every polyfilled method (current and legacy), polyfill options |
| [three.js guide](./docs/three.md) | `HTMLTexture`, `InteractionManager`, `RaycastInteractionManager`, `InteractionManagerStandalone` |
| [How it works](./docs/how-it-works.md) | The rasterisation pipeline and known limitations |
| [Performance](./docs/performance.md) | Benchmark method, full results, tips |
| [Examples](./docs/examples.md) | Every demo, with live links |
| [Browser extension](./extension/README.md) | Build and install the Chrome and Safari extensions |
| [Changelog](./CHANGELOG.md) | Release notes |

The polyfill is also built into [threepipe](https://threepipe.org) ([GitHub](https://github.com/repalash/threepipe)) and [kite3d](https://kite3d.dev) as plugins.

## Development

```bash
npm run dev              # demo site with hot reload, on port 5173
npm run build            # library build (ESM + IIFE + .d.ts)
npm run build:demo       # demo site build (GitHub Pages)
npm run build:extension  # browser extension build
npm run typecheck        # TypeScript check
```

Contributions are welcome. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

[MIT](./LICENSE)
