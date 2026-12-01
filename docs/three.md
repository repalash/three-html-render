# Using it with three.js and other renderers

← [Back to README](../README.md) · [API reference](./api.md) · [How it works](./how-it-works.md) · [Performance](./performance.md)

The package ships small helpers on top of the polyfill: an `HTMLTexture` that matches three.js's, and three ways to make the HTML on a 3D surface clickable.

- [Quick start](#quick-start)
- [`HTMLTexture`](#htmltexture)
- [Choosing an interaction manager](#choosing-an-interaction-manager)
- [With `OrbitControls`](#with-orbitcontrols)
- [`InteractionManager`](#interactionmanager)
- [`RaycastInteractionManager`](#raycastinteractionmanager)
- [`InteractionManagerStandalone`](#interactionmanagerstandalone) (no three.js)
- [Frameworks](#frameworks)

## Quick start

This mirrors the upstream three.js `webgl_materials_texture_html` example — on three >= 0.184 our `HTMLTexture` *is* the native class; on older three.js it's a fallback that captures the element as a canvas and rides three.js's standard texture pipeline. Your code is the same either way.

```html
<canvas id="canvas" content="drawable">
  <div id="content" drawable style="width:512px;height:512px;padding:20px;background:white;font-size:24px;">
    <h1>Hello from HTML</h1>
    <button onclick="this.textContent='Clicked!'">Click me</button>
    <input type="text" placeholder="Type here">
  </div>
</canvas>

<script type="module">
  import * as THREE from 'three'
  import { installHtmlInCanvasPolyfill } from 'three-html-render/polyfill'
  import { HTMLTexture } from 'three-html-render/html-texture'
  import { InteractionManager } from 'three-html-render/interaction-manager'

  installHtmlInCanvasPolyfill({ force: true }) // three.js r187 and older, see below

  const canvas = document.getElementById('canvas')
  const content = document.getElementById('content')
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 100)
  camera.position.z = 2
  const renderer = new THREE.WebGLRenderer({ canvas })
  renderer.setSize(innerWidth, innerHeight)
  renderer.setAnimationLoop(animate)

  const material = new THREE.MeshBasicMaterial({ map: new HTMLTexture(content) })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
  scene.add(mesh)

  const interactions = new InteractionManager()
  interactions.connect(renderer, camera)
  interactions.add(mesh)

  function animate() {
    interactions.update()
    renderer.render(scene, camera)
  }
</script>
```

`force: true` is for three.js r187 and older: without it Chrome 157+ shows no texture. See [three.js r184–r187 on newer Chrome](#threejs-r184r187-on-newer-chrome).

## `HTMLTexture`

Drop-in replacement for `THREE.HTMLTexture` (three.js >= 0.184).

- **three.js >= 0.184:** this *is* the native class — re-exported unchanged. `texture.image === element`, and three.js's own `WebGLTextures.setTexture2D` handles the upload (via `texElementImage2D` on r184–r187, and `texElementSubImage2D` once mrdoob/three.js#34732 lands, expected in r188).
- **three.js 0.150–0.183:** a fallback subclass. On every `paint` event from the parent canvas it calls `captureElementImage(element)` and assigns the resulting 2D canvas to `texture.image`. three.js's standard upload path handles it from there — `flipY`, colour space, state tracking all correct. The original element is kept in `texture._sourceElement` so the interaction managers can find it.

Requirement on the fallback path: append the element to a `<canvas content="drawable">` **before** constructing the texture. (Native `HTMLTexture` auto-appends from inside three.js's upload branch; we can't hook that on older versions.)

### Several textures on one canvas

On three.js r184–r187, creating an `HTMLTexture` for an element that is already inside the canvas sets `canvas.onpaint`, so with several of them only the last one created keeps updating. Update them yourself:

```js
canvas.addEventListener('paint', event => {
  for (const texture of textures)
    if (event.changedElements.includes(texture.image)) texture.needsUpdate = true
})
```

### three.js r184–r187 on newer Chrome

These three.js versions call older forms of the API. r184 needs the 6-argument `texElementImage2D()`; later Chromium builds changed it to 3 arguments (still the case in 156), and Chrome 157+, the first to ship the API by default, no longer has it. Force the polyfill unless the browser has the form r184 needs:

```js
if ( WebGL2RenderingContext.prototype.texElementImage2D?.length !== 6 ) {
  installHtmlInCanvasPolyfill( { force: true } )
}
```

Checking only that the method exists is not enough: on Chromium 156 it exists but throws when r184 calls it. The same check works for r185–r187 and for the fallback path on three.js < 0.184, which needs `captureElementImage()` to return a canvas. three.js versions with mrdoob/three.js#34732 (expected in r188) use the current API and need only a plain `installHtmlInCanvasPolyfill()`.

## Choosing an interaction manager

| Situation | Use |
|---|---|
| Flat plane, single front face, three.js | `InteractionManager` (upstream-parity API) |
| Box with multiple interactive faces, curved surfaces, clean drag semantics, three.js | `RaycastInteractionManager` |
| No three.js (raw WebGL / WebGPU / 2D) | `InteractionManagerStandalone` |

## With `OrbitControls`

`OrbitControls` calls `setPointerCapture()` on every pointerdown that reaches the canvas, including ones on your HTML. The click then goes to the canvas instead of your button. This applies to both `InteractionManager` and `RaycastInteractionManager`. Stop those events at the HTML element:

```js
for (const type of ['pointerdown', 'pointerup', 'pointermove', 'click', 'wheel'])
  element.addEventListener(type, e => e.stopPropagation())
```

Dragging outside the HTML still moves the camera. To keep wheel zoom or other canvas listeners working over the HTML, block only `pointerdown`, as [`examples/three-html-raycast.html`](../examples/three-html-raycast.html) does.

## `InteractionManager`

Port of `three/addons/interaction/InteractionManager.js`. Positions the HTML element of each registered mesh's `HTMLTexture` once per frame, so the browser dispatches pointer events natively to the real HTML. Uses `canvas.updateElementGeometry()` when available (Chromium 155+ or this polyfill), and a CSS `matrix3d` transform otherwise.

```ts
const im = new InteractionManager()
im.connect(renderer, camera)
im.add(mesh)
// in your animate loop:
im.update()
```

| Method | Description |
|---|---|
| `connect(renderer, camera)` | Store the canvas + camera. |
| `add(...objects)` | Register one or more meshes. |
| `remove(...objects)` | Unregister. |
| `update()` | Recompute the matrix3d for every registered mesh. Call once per frame. |
| `disconnect()` | Release all references. |

Math is `viewport × projection × view × world × pixelToLocal`, identical to upstream. Only change: looks up the element as `texture._sourceElement ?? texture.image` so it works both with native `HTMLTexture` and the fallback.

## `RaycastInteractionManager`

Alternative to `InteractionManager` that supports every face of a box and any curved surface with a single DOM element. Event-driven, not frame-driven.

```ts
const im = new RaycastInteractionManager()
im.connect(renderer, camera)
im.add(mesh)
// no update() call required
```

On each `pointermove` / `pointerdown` on the canvas it raycasts registered meshes, reads `intersects[0].uv`, and translates the mesh's element so its `(uv.x * w, (1 - uv.y) * h)` pixel lands on the pointer. Other managed elements are parked off-screen so stale hover / misrouted clicks don't happen. Clicks, focus, text selection, image drag — all native DOM.

Based on Jake Archibald's [curved-markup](https://github.com/jakearchibald/random-stuff/blob/main/apps/curved-markup/src/App/index.tsx) demo.

| Method | Description |
|---|---|
| `connect(renderer, camera)` | Attach `pointermove` and `pointerdown` listeners to `renderer.domElement`. |
| `add(...objects)` / `remove(...objects)` | Register / unregister meshes. |
| `update()` | No-op. Kept for API parity. |
| `disconnect()` | Detach listeners. |

## `InteractionManagerStandalone`

The `InteractionManager` math without the three.js dependency. Works with any renderer — raw WebGL, WebGPU, Canvas 2D.

```ts
const overlay = new InteractionManagerStandalone()
overlay.connect(canvas, projectionMatrix, viewMatrix)  // raw Float32Arrays
overlay.add(element, worldMatrix, { x, y, z }, localMaxZ)

// per frame:
overlay.setProjectionMatrix(projectionMatrix)
overlay.setViewMatrix(viewMatrix)
overlay.update()
```

Accepts `Float32Array` or `number[]` for every matrix. `localSize` is the mesh's local-space size; `localMaxZ` is `boundingBox.max.z` for the face you want the element to land on.

Extra over the three.js version: backface culling — when a face's normal points away from the camera the element is given `display: none` and `pointer-events: none`.

## Frameworks

Works with vanilla three.js (>= 0.150.0). The functionality is also built into [threepipe](https://threepipe.org) ([GitHub](https://github.com/repalash/threepipe)) and [kite3d](https://kite3d.dev) as plugins — manual integration isn't needed when using those frameworks.

For React Three Fiber or another three.js framework, refer to their documentation.
