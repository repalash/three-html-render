# Performance

← [Back to README](../README.md) · [API reference](./api.md) · [three.js guide](./three.md) · [How it works](./how-it-works.md)

The polyfill serialises the HTML on the main thread and rasterises it as an SVG `foreignObject` image; the native API paints canvas children inside the browser's own rendering pipeline. This page measures what that difference costs, using [`examples/benchmark.html`](../examples/benchmark.html) ([live](https://repalash.com/three-html-render/examples/benchmark.html)).

## Summary

- **Static HTML costs nothing after the first paint**, native or polyfilled: 60 fps in every run. The texture is an ordinary texture until the HTML changes.
- **Simple UIs run at full frame rate with the polyfill**, even when they change every frame.
- **The polyfill shows a change one frame plus the rasterisation time later**: about 19 ms for the simple card and 35–38 ms for the complex dashboard. Native shows it in the same frame (under 2 ms).
- **Large HTML changing every frame is the expensive case.** On an M4 Pro the polyfill keeps up 50 updates/s for the 1,148-element dashboard, and the page's frame rate drops to match. With software rendering, native and polyfill both manage about 12/s.
- **`requestPaint()` with nothing changed is cheap with the polyfill**: it serialises the element, sees it hasn't changed and skips rasterising (60 fps on the M4 Pro, 37 fps in software for the dashboard). Native Chrome repaints anyway: 13 fps for the dashboard in software.

## Method

The benchmark draws one textured quad with raw WebGL2, so the numbers are the HTML-in-Canvas work and nothing else. The HTML goes into the texture with `texElementSubImage2D()` from the canvas `paint` handler, the same call native and polyfilled.

| Scene | Size | Content |
|---|---|---|
| **simple** | 360 × 240 CSS px | A card: heading, paragraph, button, counter, progress bar (8 elements) |
| **complex** | 1024 × 1024 CSS px | A dashboard: four gradient cards with shadows, an inline SVG chart, a 160-row table with pills and emoji (1,148 elements) |

| Mode | What happens each frame |
|---|---|
| **static** | Nothing. The HTML is painted once; only the WebGL draw runs (like a camera move) |
| **repaint** | `canvas.requestPaint()` with the DOM unchanged (what many demos do to catch scrolling) |
| **mutate** | Change a counter's text and a progress bar's width, then `requestPaint()` |
| **latency** | Change the counter once the previous change has landed and three frames have passed, and time it to its `paint` event |

Each mode runs for 5 s after 30 warm-up frames, in a 1280 × 800 viewport at device pixel ratio 2 (so the complex scene is a 2048 × 2048 texture). Columns:

- **fps**: `requestAnimationFrame` rate of the page; 60 is the display's limit.
- **updates/s**: `paint` events per second, each followed by a texture upload.
- **latency**: from the DOM change to the `paint` event that carries it (average / 95th percentile).
- **first paint**: from the first `requestPaint()` to the first `paint` event.

Reproduce: run `npm run dev`, open `/examples/benchmark.html` and click **Run all**; add `?polyfillHIC` to force the polyfill in a browser that has the native API. Chrome 157+ has the native API on by default.

## Results

### Polyfill on a GPU: Apple M4 Pro, Chrome 156, macOS

three-html-render 0.2.1, average of two runs. Chrome 156 doesn't have the native API on, so this table is polyfill only.

| Scene | Mode | fps | updates/s | latency ms (avg / p95) |
|---|---|---|---|---|
| simple | static | 60 | – | – |
| simple | repaint | 60 | 60 | – |
| simple | mutate | 60 | 60 | – |
| simple | latency | 60 | – | 18.5 / 19.6 |
| complex | static | 60 | – | – |
| complex | repaint | 60 | 60 | – |
| complex | mutate | 50 | 50 | – |
| complex | latency | 60 | – | 35.4 / 37.8 |

First paint: 1–14 ms for the simple card, 11–30 ms for the dashboard (the first run on a page also collects the page's styles).

### Native vs polyfill: Chrome 160, software rendering

Both implementations in the same browser (the polyfill forced with `?polyfillHIC`), with three-html-render 0.2.1, SwiftShader software rendering on 6 CPU cores and no GPU. Average of two runs. Absolute numbers are pessimistic, since native Chrome normally rasterises on the GPU, so read this table for how the two differ, not for how fast native is on your machine.

| Scene | Mode | Native fps | Native updates/s | Native latency ms | Polyfill fps | Polyfill updates/s | Polyfill latency ms |
|---|---|---|---|---|---|---|---|
| simple | static | 57 | – | – | 60 | – | – |
| simple | repaint | 60 | 60 | – | 60 | 60 | – |
| simple | mutate | 60 | 60 | – | 60 | 60 | – |
| simple | latency | 60 | – | 0.3 / 0.5 | 60 | – | 19.1 / 20.8 |
| complex | static | 60 | – | – | 60 | – | – |
| complex | repaint | 13 | 13 | – | 37 | 37 | – |
| complex | mutate | 12 | 12 | – | 13 | 13 | – |
| complex | latency | 33 | – | 1.1 / 2.0 | 39 | – | 38.1 / 63.1 |

First paint: native 2–18 ms (simple) and 18–84 ms (complex); polyfill 8–14 ms and 19–113 ms.

How to read it:

- **Latency** is the clearest difference. Native fires `paint` in the same frame as the change, so the texture is never stale. The polyfill waits for the next animation frame, serialises the element, and decodes the SVG as an image before `paint` fires.
- **Where the time goes differs.** Native does its work inside the frame, so a big repaint makes that frame long: the complex latency run drops to 33 fps even though each change lands in about 1 ms. The polyfill's run drops to 39 fps, and each change lands about 38 ms later.
- **Unchanged content**: native repaints on every `requestPaint()`, while the polyfill compares the serialised markup and skips unchanged elements. That is why the polyfill wins the complex repaint row.
- A native run on a GPU is not included yet. Open the benchmark in Chrome 157+ to measure your own hardware.

## Tips

- **Static HTML is free.** Once painted, the texture is an ordinary texture. Moving the camera or the mesh never re-rasterises.
- **Call `requestPaint()` only when something changed.** DOM changes inside the canvas repaint by themselves with the polyfill. CSS animations do too, at up to ~30 fps. Scrolling inside the element doesn't, so call `requestPaint()` from its `scroll` event. Calling it every frame makes the polyfill serialise the element every frame to check for changes, which is cheap for small elements and adds up for large ones.
- **Split big UIs into several drawable children.** With the polyfill each child is rasterised on its own, so a ticking clock in its own element doesn't re-rasterise a 1,000-row table next to it. This works when DOM changes trigger the repaint; `requestPaint()` marks every child as changed.
- **Keep animated elements small.** A running CSS animation re-rasterises its canvas child on every repaint, and the cost grows with the element's pixel area, which is CSS size × device pixel ratio².
- **Expect a frame or more of delay with the polyfill.** A change shows up in the texture one frame plus the rasterisation time after it happens; native shows it in the same frame. That is fine for forms, dashboards and menus, and visible for text that has to follow the pointer.
