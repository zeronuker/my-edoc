import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { animDurationMs } from "./useTransitionAnim.js";
import { useRolling } from "./useRolling.js";
import { useDropdown } from "./useDropdown.js";
import {
  IconLayoutSidebar,
  IconChevronDown,
  IconZoomIn,
  IconZoomOut,
  IconBookmark,
  IconBookmarkFilled,
  IconRotate,
  IconRotateClockwise,
  IconMoon,
  IconFileText,
  IconSearch,
  IconX,
  IconEdit,
  IconInfoCircle,
  IconPresentation,
  IconMaximize,
  IconMinimize,
} from "@tabler/icons-react";
import SettingsIcon from "@brand/SettingsIcon";
import BrandBanner from "@brand/BrandBanner";
import SearchBar from "./SearchBar.jsx";
import { MIN_SCALE, MAX_SCALE } from "./viewerConstants.js";
import Slider from "./Slider.jsx";
import { NO_AUTO } from "./appHelpers.js";

const ANNOTATE_TOOLS = [
  { tool: "highlight", label: "Highlight" },
  { tool: "ink", label: "Draw" },
  { tool: "freetext", label: "Note" },
];

const VIEW_MODES = [
  { value: "single", label: "Single page" },
  { value: "continuous", label: "Continuous" },
  { value: "two-up", label: "Two-page" },
  { value: "two-up-continuous", label: "Two-page continuous" },
];

const READING_THEMES = [
  { value: "off", label: "Off" },
  { value: "night", label: "Night" },
  { value: "sepia", label: "Sepia" },
];

function fitTo(pdfViewer, value) {
  if (pdfViewer) pdfViewer.currentScaleValue = value;
}

function DesktopToolbar({
  onRotate,
  viewMode,
  viewModeLocked,
  setViewMode,
  scale,
  numPages,
  pdfViewer,
  eventBus,
  sidebarOpen,
  onToggleSidebar,
  barHidden,
  onShowBar,
  readingTheme,
  onChangeReadingTheme,
  readingBrightness,
  onChangeReadingBrightness,
  readingContrast,
  onChangeReadingContrast,
  isBookmarked,
  onToggleBookmark,
  annotationTool,
  onSetAnnotationTool,
  hasUnsavedAnnotations,
  onSaveAnnotations,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onOpenSettings,
  settingsUpdateAvailable,
}) {
  const viewMenu = useDropdown();
  const annotateMenu = useDropdown();
  const viewModeMenu = useDropdown();
  const readingThemeMenu = useDropdown();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchClosing, setSearchClosing] = useState(false);
  const searchCloseTimer = useRef(null);
  useEffect(() => () => clearTimeout(searchCloseTimer.current), []);

  function openSearch() {
    clearTimeout(searchCloseTimer.current);
    setSearchClosing(false);
    setMobileSearchOpen(true);
  }

  // Keep the search bar shown for one exit animation, then collapse it.
  function closeSearch() {
    if (searchClosing) return;
    const ms = animDurationMs();
    if (!ms) {
      setMobileSearchOpen(false);
      return;
    }
    setSearchClosing(true);
    searchCloseTimer.current = setTimeout(() => {
      setMobileSearchOpen(false);
      setSearchClosing(false);
    }, ms);
  }
  // Holds the raw typed string while the zoom field is being edited, so
  // intermediate keystrokes (e.g. "1" of "150") aren't clamped to
  // MIN_SCALE and re-rendered mid-typing. Committed to the pdfViewer (and
  // cleared, falling back to the live scale) on blur/Enter.
  const [zoomDraft, setZoomDraft] = useState(null);
  const zoomPct = useRolling(Math.round(scale * 100));
  // Set only by a click that adds a bookmark, so the icon pops for that and
  // not whenever scrolling lands on an already-bookmarked page (isBookmarked
  // is derived from the current page). Cleared as soon as the current page
  // isn't bookmarked, so leaving the page (or removing the bookmark) resets it.
  const [bookmarkPop, setBookmarkPop] = useState(false);
  useEffect(() => {
    if (!isBookmarked) setBookmarkPop(false);
  }, [isBookmarked]);

  const activeToolLabel = ANNOTATE_TOOLS.find((t) => t.tool === annotationTool)?.label ?? "Annotate";

  return (
    <div className="toolbar">
      {/* While the title bar is hidden its logo lives here: tap it to bring the bar back.
          Always mounted so it can slide in and out (App.css .ed-rowmark-slot). */}
      {onShowBar && (
        <span className={`ed-rowmark-slot${barHidden ? " open" : ""}`} inert={!barHidden}>
          <button type="button" className="ed-rowmark" onClick={onShowBar} aria-label="Show title bar" data-tip="Show title bar">
            <span className="ed-rowmark-clip" aria-hidden="true"><BrandBanner subtitle="eDoc" /></span>
          </button>
        </span>
      )}
      <button
        className="icon-btn sidebar-toggle"
        onClick={onToggleSidebar}
        aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
        aria-pressed={sidebarOpen}
      >
        <IconLayoutSidebar size={16} />
      </button>
      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group toolbar-group-nav">
        <span className="view-mode-select">
          <span className="view-mode-dropdown dropdown" ref={viewModeMenu.ref}>
            <button
              className="view-mode-trigger"
              disabled={viewModeLocked}
              data-tip={viewModeLocked ? "Each pane shows one page in split view" : undefined}
              aria-expanded={viewModeMenu.open}
              aria-label="Page view mode"
              onClick={() => viewModeMenu.setOpen((v) => !v)}
            >
              <IconFileText size={14} />
              <span className="view-mode-label">{VIEW_MODES.find((m) => m.value === viewMode)?.label}</span>
              <IconChevronDown size={10} />
            </button>
            {viewModeMenu.open && (
              <div className={`dropdown-menu${viewModeMenu.closing ? " is-closing" : ""}`}>
                {VIEW_MODES.map(({ value, label }) => (
                  <button
                    key={value}
                    className={viewMode === value ? "active" : ""}
                    onClick={() => {
                      setViewMode(value);
                      viewModeMenu.setOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </span>
        </span>

        <span className="toolbar-divider" aria-hidden="true" />

        <span className="zoom dropdown" ref={viewMenu.ref}>
          <span className="zoom-pill">
            <button aria-label="Zoom out" onClick={() => pdfViewer?.decreaseScale()}>
              <IconZoomOut size={15} />
            </button>
            <span className="zoom-seg-div" aria-hidden="true" />
            <span className="zoom-pct">
              <input
                type="text"
                inputMode="numeric"
                {...NO_AUTO}
                className="zoom-input"
                value={zoomDraft ?? zoomPct}
                aria-label="Zoom percentage"
                onFocus={(e) => e.target.select()}
                onChange={(e) => setZoomDraft(e.target.value.replace(/\D/g, ""))}
                onBlur={() => {
                  if (zoomDraft !== null) {
                    const pct = Number(zoomDraft);
                    if (pdfViewer && pct > 0) {
                      pdfViewer.currentScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, pct / 100));
                    }
                    setZoomDraft(null);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.target.blur();
                }}
              />
              <span className="zoom-pct-sep">%</span>
            </span>
            <span className="zoom-seg-div" aria-hidden="true" />
            <button aria-label="Zoom in" onClick={() => pdfViewer?.increaseScale()}>
              <IconZoomIn size={15} />
            </button>
          </span>
          <button
            className="zoom-more"
            aria-label="More view options"
            aria-expanded={viewMenu.open}
            onClick={() => viewMenu.setOpen((v) => !v)}
          >
            <IconChevronDown size={16} />
          </button>
          {viewMenu.open && (
            <div className={`dropdown-menu${viewMenu.closing ? " is-closing" : ""}`}>
              <button
                onClick={() => {
                  fitTo(pdfViewer, "page-width");
                  viewMenu.setOpen(false);
                }}
              >
                Fit width
              </button>
              <button
                onClick={() => {
                  fitTo(pdfViewer, "page-fit");
                  viewMenu.setOpen(false);
                }}
              >
                Fit page
              </button>
              <span className="dropdown-sep" />
              <button
                aria-label="Rotate page left"
                onClick={() => {
                  onRotate(270);
                  viewMenu.setOpen(false);
                }}
              >
                <IconRotate size={16} /> Rotate page left
              </button>
              <button
                aria-label="Rotate page right"
                onClick={() => {
                  onRotate(90);
                  viewMenu.setOpen(false);
                }}
              >
                <IconRotateClockwise size={16} /> Rotate page right
              </button>
              {fullscreenSupported && (
                <>
                  <span className="dropdown-sep" />
                  <button
                    onClick={() => {
                      onToggleFullscreen();
                      viewMenu.setOpen(false);
                    }}
                  >
                    {isFullscreen ? <IconMinimize size={16} /> : <IconMaximize size={16} />}
                    {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  </button>
                </>
              )}
            </div>
          )}
        </span>
      </div>

      <span className="toolbar-divider" aria-hidden="true" />

      <div className="toolbar-group toolbar-group-tools">
        <button
          className={`bookmark-toggle${isBookmarked ? " active" : ""}${bookmarkPop ? " pop" : ""}`}
          aria-label={isBookmarked ? "Remove bookmark for this page" : "Bookmark this page"}
          aria-pressed={isBookmarked}
          data-tip="Bookmark this page"
          disabled={!numPages}
          onClick={() => {
            if (!isBookmarked) setBookmarkPop(true);
            onToggleBookmark();
          }}
        >
          {isBookmarked ? <IconBookmarkFilled size={16} /> : <IconBookmark size={16} />}
        </button>

        <span className="annotate dropdown" ref={annotateMenu.ref}>
          <button
            className={`annotate-tool${annotationTool ? " active" : ""}`}
            aria-expanded={annotateMenu.open}
            aria-label={activeToolLabel}
            onClick={() => annotateMenu.setOpen((v) => !v)}
          >
            <IconEdit size={14} className="annotate-icon" aria-hidden="true" />
            <span className="annotate-label">{activeToolLabel}</span> <IconChevronDown size={16} />
          </button>
          {annotateMenu.open && (
            <div className={`dropdown-menu${annotateMenu.closing ? " is-closing" : ""}`}>
              {ANNOTATE_TOOLS.map(({ tool, label }) => (
                <button
                  key={tool}
                  className={annotationTool === tool ? "active" : ""}
                  aria-pressed={annotationTool === tool}
                  disabled={!numPages}
                  onClick={() => {
                    onSetAnnotationTool(annotationTool === tool ? null : tool);
                    annotateMenu.setOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
              <span className="dropdown-sep" />
              <button
                disabled={!hasUnsavedAnnotations}
                onClick={() => {
                  onSaveAnnotations();
                  annotateMenu.setOpen(false);
                }}
              >
                Save
              </button>
            </div>
          )}
        </span>
        <span className="toolbar-divider" aria-hidden="true" />

        <span className="reading-theme dropdown" ref={readingThemeMenu.ref}>
          <button
            className={`reading-theme-trigger${
              readingTheme !== "off" || readingBrightness !== 100 || readingContrast !== 100 ? " active" : ""
            }`}
            aria-expanded={readingThemeMenu.open}
            aria-label="Reading theme"
            data-tip="Reading theme"
            onClick={() => readingThemeMenu.setOpen((v) => !v)}
          >
            <IconMoon size={16} />
          </button>
          {readingThemeMenu.open && (
            <div className={`dropdown-menu${readingThemeMenu.closing ? " is-closing" : ""}`}>
              {READING_THEMES.map(({ value, label }) => (
                <button
                  key={value}
                  className={readingTheme === value ? "active" : ""}
                  onClick={() => {
                    onChangeReadingTheme(value);
                    readingThemeMenu.setOpen(false);
                  }}
                >
                  {label}
                </button>
              ))}
              <span className="dropdown-sep" />
              <div className="reading-theme-sliders">
                <label>
                  <span>Brightness</span>
                  <span className="reading-theme-slider-value">{readingBrightness}%</span>
                </label>
                <Slider
                  min={50}
                  max={150}
                  value={readingBrightness}
                  aria-label="Reading brightness"
                  onChange={onChangeReadingBrightness}
                />
                <label>
                  <span>Contrast</span>
                  <span className="reading-theme-slider-value">{readingContrast}%</span>
                </label>
                <Slider
                  min={50}
                  max={150}
                  value={readingContrast}
                  aria-label="Reading contrast"
                  onChange={onChangeReadingContrast}
                />
              </div>
            </div>
          )}
        </span>
        <span className="toolbar-divider" aria-hidden="true" />

        <span className={`search-wrap${mobileSearchOpen ? " open" : ""}${searchClosing ? " closing" : ""}`}>
          <button
            className="search-toggle"
            aria-label="Search"
            onClick={openSearch}
          >
            <IconSearch size={16} />
          </button>
          <SearchBar eventBus={eventBus} />
          <button
            className="search-close"
            aria-label="Close search"
            onClick={closeSearch}
          >
            <IconX size={16} />
          </button>
        </span>
      </div>

      {onOpenSettings && (
        <>
          <span className="toolbar-divider" aria-hidden="true" />
          <button
            className="icon-btn settings-toggle"
            onClick={onOpenSettings}
            aria-label={settingsUpdateAvailable ? "Settings · update available" : "Settings"}
          >
            <SettingsIcon size={16} />
            {settingsUpdateAvailable && <span className="update-dot" />}
          </button>
        </>
      )}
    </div>
  );
}

// Keep in sync with the narrow-phone breakpoint in App.css.
const PHONE_QUERY = "(max-width: 599px)";

function subscribePhone(onChange) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

function Chips({ options, value, onPick, disabled, cols }) {
  return (
    <div className={`td-grid td-cols-${cols}`}>
      {options.map(({ value: v, label }) => (
        <button
          key={v}
          className={`td-chip${value === v ? " on" : ""}`}
          aria-pressed={value === v}
          disabled={disabled}
          onClick={() => onPick(v)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Phone layout: the same controls as the toolbar, laid out as a
// panel along the bottom (opened from the floating ⋮) instead of a row of icon buttons.
function PhoneDrawer({
  onRotate,
  open,
  onClose,
  viewMode,
  setViewMode,
  scale,
  numPages,
  pdfViewer,
  eventBus,
  readingTheme,
  onChangeReadingTheme,
  readingBrightness,
  onChangeReadingBrightness,
  readingContrast,
  onChangeReadingContrast,
  isBookmarked,
  onToggleBookmark,
  annotationTool,
  onSetAnnotationTool,
  hasUnsavedAnnotations,
  onSaveAnnotations,
  onShowInfo,
  onStartPresentation,
  isFullscreen,
  fullscreenSupported,
  onToggleFullscreen,
  onOpenSettings,
  settingsUpdateAvailable,
}) {
  const zoomPct = useRolling(Math.round(scale * 100));
  // Tell the floating pills how high the open panel is (App.css .page-pill bottom); 0 when shut.
  const panelRef = useRef(null);
  useEffect(() => {
    const el = panelRef.current;
    const root = document.documentElement.style;
    if (!el || !open) {
      root.setProperty("--tools-h", "0px");
      return undefined;
    }
    const ro = new ResizeObserver(() => root.setProperty("--tools-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.setProperty("--tools-h", "0px");
    };
  }, [open]);
  // A tap anywhere outside the panel closes it (a click, so starting a scroll does not). The ⋮/✕
  // button toggles the panel itself, so it is left out here.
  useEffect(() => {
    if (!open) return undefined;
    const closeOnOutside = (e) => {
      if (panelRef.current?.contains(e.target) || e.target.closest?.(".tools-pill")) return;
      onClose();
    };
    document.addEventListener("click", closeOnOutside, true);
    return () => document.removeEventListener("click", closeOnOutside, true);
  }, [open, onClose]);
  return (
    <div ref={panelRef} className={`toolbar-drawer${open ? " open" : ""}`}>
      <div className="td-head">
        <div className="td-search">
          <SearchBar eventBus={eventBus} />
        </div>
      </div>

      <section>
        <p className="td-label">Page view</p>
        <Chips options={VIEW_MODES} value={viewMode} onPick={setViewMode} cols={2} />
      </section>

      <section>
        <p className="td-label">Zoom</p>
        <div className="td-zoom">
          <button aria-label="Zoom out" onClick={() => pdfViewer?.decreaseScale()}>
            <IconZoomOut size={18} />
          </button>
          <span>{zoomPct}%</span>
          <button aria-label="Zoom in" onClick={() => pdfViewer?.increaseScale()}>
            <IconZoomIn size={18} />
          </button>
        </div>
        <div className="td-grid td-cols-4">
          <button className="td-chip" onClick={() => fitTo(pdfViewer, "page-width")}>Fit width</button>
          <button className="td-chip" onClick={() => fitTo(pdfViewer, "page-fit")}>Fit page</button>
          <button className="td-chip" aria-label="Rotate page left" onClick={() => onRotate(270)}>
            <IconRotate size={18} />
          </button>
          <button className="td-chip" aria-label="Rotate page right" onClick={() => onRotate(90)}>
            <IconRotateClockwise size={18} />
          </button>
        </div>
      </section>

      <section>
        <p className="td-label">Annotate</p>
        <Chips
          options={ANNOTATE_TOOLS.map(({ tool, label }) => ({ value: tool, label }))}
          value={annotationTool}
          onPick={(tool) => onSetAnnotationTool(annotationTool === tool ? null : tool)}
          disabled={!numPages}
          cols={3}
        />
        <button className="td-chip td-save" disabled={!hasUnsavedAnnotations} onClick={onSaveAnnotations}>
          Save annotations
        </button>
      </section>

      <section>
        <p className="td-label">Reading theme</p>
        <Chips options={READING_THEMES} value={readingTheme} onPick={onChangeReadingTheme} cols={3} />
        <div className="td-slider">
          <span>Brightness</span>
          <span>{readingBrightness}%</span>
          <Slider
            min={50}
            max={150}
            value={readingBrightness}
            aria-label="Reading brightness"
            onChange={onChangeReadingBrightness}
          />
        </div>
        <div className="td-slider">
          <span>Contrast</span>
          <span>{readingContrast}%</span>
          <Slider
            min={50}
            max={150}
            value={readingContrast}
            aria-label="Reading contrast"
            onChange={onChangeReadingContrast}
          />
        </div>
      </section>

      <button
        className={`td-row${isBookmarked ? " on" : ""}`}
        aria-pressed={isBookmarked}
        disabled={!numPages}
        onClick={onToggleBookmark}
      >
        {isBookmarked ? <IconBookmarkFilled size={18} /> : <IconBookmark size={18} />}
        {isBookmarked ? "Remove bookmark for this page" : "Bookmark this page"}
      </button>
      <button
        className="td-row"
        disabled={!numPages}
        onClick={() => {
          onClose();
          onShowInfo();
        }}
      >
        <IconInfoCircle size={18} />
        Document properties
      </button>
      <button
        className="td-row"
        disabled={!numPages}
        onClick={() => {
          onClose();
          onStartPresentation();
        }}
      >
        <IconPresentation size={18} />
        Presentation mode
      </button>
      {fullscreenSupported && (
        <button
          className="td-row"
          onClick={() => {
            onClose();
            onToggleFullscreen();
          }}
        >
          {isFullscreen ? <IconMinimize size={18} /> : <IconMaximize size={18} />}
          {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        </button>
      )}
      <button
        className="td-row"
        onClick={() => {
          onClose();
          onOpenSettings();
        }}
      >
        <span className="td-row-icon">
          <SettingsIcon size={18} />
          {settingsUpdateAvailable && <span className="update-dot" />}
        </span>
        {settingsUpdateAvailable ? "Settings · update available" : "Settings"}
      </button>
    </div>
  );
}

export default function Toolbar({ drawerOpen, onCloseDrawer, ...props }) {
  const phone = useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
  );
  return phone ? (
    <PhoneDrawer open={drawerOpen} onClose={onCloseDrawer} {...props} />
  ) : (
    <DesktopToolbar {...props} />
  );
}
