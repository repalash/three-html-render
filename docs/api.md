# API reference

← [Back to README](../README.md) · [three.js guide](./three.md) · [How it works](./how-it-works.md) · [Performance](./performance.md)

- [Package exports](#package-exports)
- [What gets polyfilled](#what-gets-polyfilled)
- [`installHtmlInCanvasPolyfill(options?)`](#installhtmlincanvaspolyfilloptions)
- [`uninstallHtmlInCanvasPolyfill()`](#uninstallhtmlincanvaspolyfill)
- [`getHtmlRenderer()`](#gethtmlrenderer)
- three.js helpers (`HTMLTexture`, interaction managers): see the [three.js guide](./three.md)

## Package exports

| Subpath | Exports |
|---|---|
| `three-html-render/polyfill` | `installHtmlInCanvasPolyfill`, `uninstallHtmlInCanvasPolyfill`, `getHtmlRenderer` |
| `three-html-render/html-texture` | `HTMLTexture` |
| `three-html-render/interaction-manager` | `InteractionManager` |
| `three-html-render/raycast-interaction-manager` | `RaycastInteractionManager` |
| `three-html-render/interaction-manager-standalone` | `InteractionManagerStandalone` |

Canonical importmap for the CDN deployment:

```json
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.184.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.184.0/examples/jsm/",
    "three-html-render/polyfill": "https://cdn.jsdelivr.net/npm/three-html-render/dist/polyfill.mjs",
    "three-html-render/html-texture": "https://cdn.jsdelivr.net/npm/three-html-render/dist/html-texture.js",
    "three-html-render/interaction-manager": "https://cdn.jsdelivr.net/npm/three-html-render/dist/interaction-manager.js",
    "three-html-render/raycast-interaction-manager": "https://cdn.jsdelivr.net/npm/three-html-render/dist/raycast-interaction-manager.js",
    "three-html-render/interaction-manager-standalone": "https://cdn.jsdelivr.net/npm/three-html-render/dist/interaction-manager-standalone.js"
  }
}
```

## What gets polyfilled

The polyfill implements the [WICG HTML-in-Canvas](https://github.com/WICG/html-in-canvas) API surface as shipped in Chromium 155+ ([#174](https://github.com/WICG/html-in-canvas/issues/174), [#179](https://github.com/WICG/html-in-canvas/issues/179)):

| API                                                          | Target                     | Description                                                                                       |
|--------------------------------------------------------------|----------------------------|---------------------------------------------------------------------------------------------------|
| `content="drawable"` / `canvas.content`                      | `HTMLCanvasElement`        | Opts canvas children into layout and drawing                                                      |
| `drawable`                                                   | canvas children            | Marks an element as drawable. Native Chromium requires it on every child it draws or positions; the polyfill doesn't check |
| `onpaint` / `paint` event                                    | `HTMLCanvasElement`        | Fired when children need re-rendering, with `changedElements`                                     |
| `requestPaint()`                                             | `HTMLCanvasElement`        | Request a paint event on the next frame                                                           |
| `captureElementImage(element)`                               | `HTMLCanvasElement`        | Snapshot of a child element (accepted wherever an `ElementImage` is)                              |
| `getElementImageDefaultSize(element)`                        | `HTMLCanvasElement`        | `{width, height}` of the snapshot in canvas pixels (CSS size × `canvas.width / clientWidth`)      |
| `updateElementGeometry(element, {canvasTransform})`          | `HTMLCanvasElement`        | Position the element's DOM box (hit testing, focus) where it is drawn, in canvas CSS px           |
| `clearElementGeometry(element)`                              | `HTMLCanvasElement`        | Reset the element's geometry                                                                      |
| `getElementTransform(element)`                               | `HTMLCanvasElement`        | The current canvas transform of the element, or identity                                          |
| `drawElementImage(element, [sx, sy, sw, sh,] dx, dy[, dw, dh][, options])` | `CanvasRenderingContext2D` | Draw a child element. Keeps its DOM geometry in sync unless `{preserveElementGeometry: true}` |
| `texElementSubImage2D(target, level, x, y, element, config?)`| `WebGL(2)RenderingContext` | Copy a child element into an already allocated texture                                            |
| `drawElementImageToTexture({source}, {texture, size?})`      | `GPUQueue`                 | Copy a child element into a WebGPU texture                                                        |

`updateElementGeometry`'s `canvasClip` option is accepted but not implemented.

### Legacy API (Chromium 138–154, three.js r184–r187)

Still supported, so existing pages and older three.js keep working:

| API                                            | Target                     | Description                                                       |
|------------------------------------------------|----------------------------|-------------------------------------------------------------------|
| `layoutsubtree`                                | `HTMLCanvasElement`        | Old name of `content="drawable"`                                  |
| `getElementTransform(element, drawTransform)`  | `HTMLCanvasElement`        | CSS transform to align a DOM overlay with the drawn position      |
| `drawElementImage(element, x, y)`              | `CanvasRenderingContext2D` | On `layoutsubtree` canvases, returns a `DOMMatrix` and does not move the element |
| `texElementImage2D(target, level, …, element)` | `WebGLRenderingContext`    | Allocate and upload a child element as a WebGL texture            |
| `copyElementImageToTexture(element, …, dest)`  | `GPUQueue`                 | Upload a child element as a WebGPU texture                        |

## `installHtmlInCanvasPolyfill(options?)`

Installs the polyfill on all `<canvas content="drawable">` (and legacy `<canvas layoutsubtree>`) elements. Safe to call multiple times — it's idempotent.

| Option       | Type      | Default | Description                                                                                |
|--------------|-----------|---------|--------------------------------------------------------------------------------------------|
| `force`      | `boolean` | `false` | Install even if the native API is already present. Also activates when `?polyfillHIC` is in the URL. |
| `pageStyles` | `string`  | —       | Additional CSS to inline into the rasterised SVG.                                           |
| `animations` | `boolean` | `true` | Repaint children while a CSS animation runs (up to ~30 fps). Turn off to save CPU with heavy animated content. Script-tag users: set `window.__HIC_ANIMATIONS__ = false` before the polyfill loads. |

If the browser already implements the API natively, the call does nothing unless `force` is set, so you can always ship it.

## `uninstallHtmlInCanvasPolyfill()`

Cleanly removes the polyfill, restoring all patched prototypes, tearing down canvas states, and disconnecting observers.

## `getHtmlRenderer()`

Returns the internal `HtmlRenderer` instance used by the polyfill. Useful for advanced operations:

```js
import { getHtmlRenderer } from 'three-html-render/polyfill'
getHtmlRenderer().invalidatePageStylesCss()  // re-collect page styles after a runtime change
```
