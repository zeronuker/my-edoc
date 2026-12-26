import { useEffect, useRef } from "react";
import { EventBus, PDFLinkService, PDFFindController, PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import "pdfjs-dist/web/pdf_viewer.css";
import { buildReadingFilter, isExternalLink } from "./appHelpers.js";
import { MIN_SCALE, MAX_SCALE } from "./viewerConstants.js";

// How long a pinch has to pause before the pages are drawn sharp at the new
// zoom (pdf.js's own default for pinch / ctrl+wheel zoom).
const PINCH_REDRAW_DELAY_MS = 400;

// Touch gestures: tap zones (single/two-up) to flip a page, horizontal
// swipe (two-up only) to flip a spread, pinch (all modes) to zoom.
// The two continuous modes get none of this — native scroll already does the
// "swipe to move through the document" job.
function attachTouchGestures(el, pdfViewer, viewMode, annotationTool, tapGuardRef) {
  const pointers = new Map();
  let pinchStartDist = null;
  let pinchStartScale = null;
  let isPinching = false;
  let singleStart = null;

  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function onPointerDown(e) {
    if (e.pointerType !== "touch") return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      singleStart = { x: e.clientX, y: e.clientY, time: Date.now() };
    } else if (pointers.size === 2) {
      isPinching = true;
      singleStart = null;
      const [a, b] = [...pointers.values()];
      pinchStartDist = dist(a, b);
      pinchStartScale = pdfViewer.currentScale;
    }
  }

  function onPointerMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2 && pinchStartDist) {
      const [a, b] = [...pointers.values()];
      const ratio = dist(a, b) / pinchStartDist;
      const target = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pinchStartScale * ratio));
      // Pages are stretched at once (cheap) and only drawn sharp again once
      // the pinch pauses: setting currentScale re-drew every visible page on
      // every finger movement, which is what made pinching stutter. The zoom
      // stays centred between the fingers.
      pdfViewer.updateScale({
        drawingDelay: PINCH_REDRAW_DELAY_MS,
        scaleFactor: target / pdfViewer.currentScale,
        origin: [(a.x + b.x) / 2, (a.y + b.y) / 2],
      });
    }
  }

  function onPointerEnd(e) {
    const wasSingle = pointers.size === 1 && !isPinching;
    const start = singleStart;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      isPinching = false;
      pinchStartDist = null;
    }
    singleStart = null;
    if (e.pointerType !== "touch") return;
    // The touch that made this pane the active one in a split (see Pane.jsx)
    // only does that; it doesn't also turn the page.
    const activating = tapGuardRef?.current;
    if (tapGuardRef) tapGuardRef.current = false;
    if (activating || !wasSingle || !start) return;
    // Links and form fields keep their own taps — a tap on a field near the
    // page edge must focus it, not turn the page.
    if (e.target.closest("a, input, textarea, select, button")) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const dt = Date.now() - start.time;
    // An annotation tool being active means taps/drags near the edges are
    // meant for drawing/placing a note there, not turning the page — the
    // same gesture that flips pages would otherwise fight with annotating
    // near the margins.
    const annotating = !!annotationTool;
    const enableSwipe = viewMode === "two-up" && !annotating;
    const enableTap = viewMode !== "continuous" && viewMode !== "two-up-continuous" && !annotating;

    if (enableSwipe && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) pdfViewer.nextPage();
      else pdfViewer.previousPage();
    } else if (enableTap && Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 300) {
      // Outer 25% on each side flips; the middle 50% is a dead zone so a tap
      // meant for reading/selecting text near the center doesn't also turn
      // the page. Same split for single- and two-page view: el is the live
      // reading-pane width, so this already accounts for the sidebar being
      // open or closed without any extra handling.
      const tapX = e.clientX - el.getBoundingClientRect().left;
      const ratio = tapX / el.clientWidth;
      if (ratio < 0.25) pdfViewer.previousPage();
      else if (ratio > 0.75) pdfViewer.nextPage();
    }
  }

  el.addEventListener("pointerdown", onPointerDown);
  el.addEventListener("pointermove", onPointerMove);
  el.addEventListener("pointerup", onPointerEnd);
  el.addEventListener("pointercancel", onPointerEnd);
  return () => {
    el.removeEventListener("pointerdown", onPointerDown);
    el.removeEventListener("pointermove", onPointerMove);
    el.removeEventListener("pointerup", onPointerEnd);
    el.removeEventListener("pointercancel", onPointerEnd);
  };
}

// Presentation mode: a mouse click advances like a slide deck — the left
// quarter goes back, anywhere else forward. Touch is left to the tap zones
// above (a tap also sends a click, so reacting to it here would flip twice);
// links, form fields and text selections keep their own clicks.
function advanceOnClick(e, pdfViewer) {
  if (e.pointerType !== "mouse" || e.button !== 0) return;
  if (e.target.closest("a, button, input, textarea, select")) return;
  if (window.getSelection().toString()) return;
  const el = e.currentTarget;
  const ratio = (e.clientX - el.getBoundingClientRect().left) / el.clientWidth;
  if (ratio < 0.25) pdfViewer.previousPage();
  else pdfViewer.nextPage();
}

// A web link printed on a page would replace the whole app: ask first, like the outline's links do.
// Internal links ("#…") stay with pdf.js.
function askBeforeLink(e, onOpenLink) {
  const link = e.target.closest(".annotationLayer a[href]");
  if (!link || link.getAttribute("href").startsWith("#") || !isExternalLink(link.href)) return;
  e.preventDefault();
  onOpenLink(link.href);
}

// Thin React wrapper around pdf.js's own viewer widget (PDFViewer +
// PDFFindController), instead of a hand-rolled canvas renderer — gets
// text selection, find-and-highlight, and zoom presets for free, the
// same engine Firefox's built-in PDF viewer uses.
export default function PdfViewer({
  viewMode,
  onReady,
  readingTheme,
  readingBrightness,
  readingContrast,
  annotationTool,
  presenting,
  tapGuardRef,
  onOpenLink,
}) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const pdfViewerRef = useRef(null);

  useEffect(() => {
    const eventBus = new EventBus();
    const linkService = new PDFLinkService({ eventBus });
    const findController = new PDFFindController({ eventBus, linkService });
    const pdfViewer = new PDFViewer({
      container: containerRef.current,
      viewer: viewerRef.current,
      eventBus,
      linkService,
      findController,
    });
    linkService.setViewer(pdfViewer);
    pdfViewerRef.current = pdfViewer;
    onReady?.({ pdfViewer, eventBus, findController, linkService });
    // ponytail: construct exactly once per mount; onReady is only ever
    // called right here, so it deliberately isn't in the dep array.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pdfViewerRef.current) return;
    return attachTouchGestures(containerRef.current, pdfViewerRef.current, viewMode, annotationTool, tapGuardRef);
  }, [viewMode, annotationTool, tapGuardRef]);

  // pdf.js only resolves a named scale ("page-fit", "page-width", ...) into
  // an actual number on load — it doesn't re-fit when the container is
  // resized afterward (e.g. collapsing the sidebar/topbar, or a window
  // resize). Reassigning currentScaleValue to itself forces it to
  // recompute against the container's current size.
  useEffect(() => {
    if (!pdfViewerRef.current || !containerRef.current) return;
    const pdfViewer = pdfViewerRef.current;
    // Trailing debounce: dragging the window resizes this container on every
    // frame, and recomputing the scale (a full pdf.js re-layout) each time
    // stutters. Wait until the resizing settles.
    let timer = null;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // A hidden pane (display:none) has nothing to fit, and pdf.js logs an
        // error trying to scroll in one.
        if (!containerRef.current?.offsetParent) return;
        // A sidebar / title bar slide fits the page itself (slidePages.js).
        if (containerRef.current.dataset.sliding !== undefined) return;
        const value = pdfViewer.currentScaleValue;
        if (value && isNaN(value)) pdfViewer.currentScaleValue = value;
      }, 150);
    });
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, []);

  return (
    <div className="viewer-area">
      <div
        className="pdf-viewer-container"
        style={{ "--reading-filter": buildReadingFilter(readingTheme, readingBrightness, readingContrast) }}
        data-reading-theme={readingTheme}
        ref={containerRef}
        onClick={(e) => askBeforeLink(e, onOpenLink)}
        onPointerUp={presenting ? (e) => advanceOnClick(e, pdfViewerRef.current) : undefined}
        // No browser right-click menu over the page. A touch long-press fires
        // this too, and must keep the phone's own text selection.
        onContextMenu={(e) => e.nativeEvent.pointerType !== "touch" && e.preventDefault()}
      >
        <div className="pdfViewer" ref={viewerRef} />
      </div>
    </div>
  );
}
