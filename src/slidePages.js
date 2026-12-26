// Keeps the open page travelling smoothly while the sidebar or title bar slides. The page is
// re-fitted to its final size at once (not 150ms into the slide, which made it jump), then drawn
// from where it was to where it ends up with a transform on the .pdfViewer element.

const namedScale = (viewer) => {
  const value = viewer.currentScaleValue;
  return value && Number.isNaN(Number(value)) ? value : null;
};

// Call while the DOM still shows the old layout.
export function measurePages(viewers) {
  return viewers
    .filter((viewer) => viewer?.pdfDocument && viewer.container.offsetParent)
    .map((viewer) => {
      const page = viewer.getPageView(viewer.currentPageNumber - 1)?.div;
      const box = viewer.container.getBoundingClientRect();
      return { viewer, page, rect: page?.getBoundingClientRect(), width: box.width, height: box.height };
    });
}

// Call with the new layout in place and before anything is animated. (dx, dy) is where the layer
// holding the viewer starts its slide, relative to where it ends. Returns the clean-ups.
export function slidePages(before, { dx = 0, dy = 0 }, opts) {
  const undo = [];
  for (const { viewer, page, rect, width, height } of before) {
    if (!page?.isConnected) continue;
    const { container, viewer: content } = viewer;
    const area = container.parentElement;
    container.dataset.sliding = ""; // PdfViewer's resize re-fit stays out of the way
    const value = namedScale(viewer);
    if (value) viewer.currentScaleValue = value;
    const final = page.getBoundingClientRect();
    // The bigger box and the shifted pages below both leave less to scroll, which would move the
    // page by a few px and leave it there. Spare room underneath holds the position meanwhile.
    content.style.marginBottom = `${height}px`;
    // Where the box shrank, keep it as big as before until the slide ends, growing away from the
    // edge it slides from (off screen), so no blank strip shows and the page isn't cut off.
    const box = container.getBoundingClientRect();
    container.style.right = `${Math.min(0, box.width - width)}px`;
    container.style.bottom = `${Math.min(0, box.height - height)}px`;
    area.style.overflow = "visible";
    const wide = page.getBoundingClientRect();
    const origin = content.getBoundingClientRect();
    const at = (x, y, s) =>
      `translate(${x - origin.left - s * (wide.left - origin.left)}px, ${y - origin.top - s * (wide.top - origin.top)}px) scale(${s})`;
    content.style.transformOrigin = "0 0";
    const animation = content.animate(
      [{ transform: at(rect.left - dx, rect.top - dy, rect.width / final.width) }, { transform: at(final.left, final.top, 1) }],
      { ...opts, fill: "forwards" }
    );
    const end = () => {
      animation.cancel();
      container.style.right = container.style.bottom = area.style.overflow = "";
      content.style.transformOrigin = content.style.marginBottom = "";
      delete container.dataset.sliding;
    };
    animation.onfinish = end;
    undo.push(end);
  }
  return undo;
}

// The copy that slides out after the sidebar / title bar has left the layout. It goes inside the
// app (not <body>) so it keeps the app's font and rules, and gets the scroll positions and drawn
// thumbnails a plain clone loses.
export function slideOutCopy(app, el, style, ...classes) {
  const copy = el.cloneNode(true);
  copy.classList.add("slide-ghost", ...classes); // before it goes in: scroll positions need its size
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, style);
  app.append(copy);
  const originals = el.querySelectorAll("*");
  copy.querySelectorAll("*").forEach((node, i) => {
    const original = originals[i];
    node.scrollTop = original.scrollTop;
    node.scrollLeft = original.scrollLeft;
    if (node instanceof HTMLCanvasElement && original.width) node.getContext("2d").drawImage(original, 0, 0);
  });
  return copy;
}
