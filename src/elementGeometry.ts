type GeometryCanvas = HTMLCanvasElement & {
    content?: string
    updateElementGeometry?: (element: Element, options: {canvasTransform: DOMMatrixInit}) => void
    clearElementGeometry?: (element: Element) => void
}

// Which path last positioned each element, so switching paths doesn't leave
// the other one's transform behind (natively the two would combine).
const cssPositioned = new WeakSet<HTMLElement>()
const geometryCanvas = new WeakMap<HTMLElement, GeometryCanvas>()
let warnedNotDrawable = false

/**
 * Places a canvas child so the browser hit-tests it where it is drawn.
 * `canvasTransform` maps the element's CSS px into the canvas's CSS px.
 *
 * Uses `canvas.updateElementGeometry()` (HTML-in-Canvas, Chromium 155+ and
 * this polyfill) when the canvas is `content="drawable"` and the element is
 * its `drawable` child, which is the only way to position drawable children
 * on the new API. Otherwise falls back to a CSS transform, as on the legacy
 * `layoutsubtree` API or for plain overlays.
 *
 * Non-finite matrices (e.g. a zero-size element) are skipped.
 */
export function setElementCanvasTransform(
    canvas: HTMLCanvasElement | null,
    element: HTMLElement,
    canvasTransform: DOMMatrix,
): void {
    const values = canvasTransform.toFloat64Array()
    for (let i = 0; i < values.length; i++) if (!Number.isFinite(values[i])) return

    const c = canvas as GeometryCanvas | null
    if (c && c.content === 'drawable' && typeof c.updateElementGeometry === 'function' && element.parentNode === c) {
        // Native Chromium throws on children without the `drawable` attribute
        // (three.js before mrdoob/three.js#34732 doesn't add it); the
        // polyfill doesn't need it.
        if (element.hasAttribute('drawable') || (window as any).__HTML_IN_CANVAS_POLYFILL__) {
            if (cssPositioned.delete(element)) {
                element.style.removeProperty('transform')
                element.style.removeProperty('transform-origin')
            }
            c.updateElementGeometry(element, {canvasTransform})
            geometryCanvas.set(element, c)
            return
        }
        if (!warnedNotDrawable) {
            warnedNotDrawable = true
            console.warn('[three-html-render] canvas child without the `drawable` attribute: positioned with a CSS transform, which Chromium 155+ does not hit-test. Add `drawable` to the element.')
        }
    }
    const prev = geometryCanvas.get(element)
    if (prev) {
        geometryCanvas.delete(element)
        try { prev.clearElementGeometry?.(element) } catch { /* no longer its child */ }
    }
    element.style.transformOrigin = '0 0'
    element.style.transform = canvasTransform.toString()
    cssPositioned.add(element)
}
