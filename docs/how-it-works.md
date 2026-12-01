# How it works

← [Back to README](../README.md) · [API reference](./api.md) · [three.js guide](./three.md) · [Performance](./performance.md)

1. The polyfill moves `<canvas>` children into an off-screen host div, and rasterises them via `<svg><foreignObject>` → `<img>` → 2D canvas.
2. CSS pseudo-classes (`:hover`, `:focus`, `:active`, `:focus-visible`, `:focus-within`) are rewritten to real classes (`.pseudo-hover`, …) and injected into the SVG stylesheet. Mouse / focus / pointer events on the host overlay toggle those classes.
3. Input caret and text selection are measured from the live DOM and injected as positioned `<div>` elements into the SVG clone.
4. `requestPaint` / `onpaint` let the consumer control when rasterisation happens (rAF-coalesced). A `MutationObserver` marks the changed canvas child dirty, so DOM changes repaint on their own. Each child is rasterised separately, and a child whose serialised SVG hasn't changed is skipped, so `requestPaint()` with nothing changed is cheap. See [Performance](./performance.md).
5. An interaction manager (matrix3d or raycast) positions the DOM overlay so the browser handles hit-testing natively.
6. Each frame the texture is uploaded through the best available WebGL / WebGPU path.

## Known limitations

- Textarea internal scroll isn't reflected in the texture (content renders at scroll offset 0).
- `contenteditable` elements don't get caret / selection rendering.
- Dynamic stylesheets added after the polyfill installs need `getHtmlRenderer().invalidatePageStylesCss()` to be picked up.
- `:visited` cannot be polyfilled (browser privacy restriction).
- Some CSS features render slightly differently inside SVG foreignObject (form-control appearance, `color-scheme`).
- Firefox draws no native checkboxes, radio buttons or range slider tracks inside SVG foreignObject, so they are missing from the texture there (they still work, and text inputs and buttons render). Style them with CSS (`appearance: none`) if they need to show up in Firefox.
- The polyfill floors fractional font sizes, line heights, vertical margins, padding and borders on canvas children (written inline when a child is attached) to prevent sub-pixel drift between texture and DOM overlay. Heights are left alone. Set `window.__HIC_MUTATE_DOM__ = false` before installing to disable this.
- A CSS animation is drawn into the texture when it is the only CSS animation on its element; it repaints at up to ~30 fps while it runs and the canvas is rendered (`animations: false` turns this off). CSS transitions jump to their end state; Web Animations (`el.animate()`), scroll-driven animations, `::before`/`::after` animations and elements with several CSS animations at once are not animated in the texture.
