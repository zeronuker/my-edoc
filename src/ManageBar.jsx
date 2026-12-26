import { useEffect, useRef } from "react";
import {
  IconChecks,
  IconCopy,
  IconFolderShare,
  IconLayersIntersect,
  IconLock,
  IconPencil,
  IconRotate2,
  IconSquareOff,
  IconStar,
  IconStarFilled,
  IconStarOff,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { STAR_COLORS } from "./appHelpers.js";
import { useDropdown } from "./useDropdown.js";
import { useRolling } from "./useRolling.js";
import { usePresence } from "./usePresence.js";

// One icon-over-label button; every action in the bar is one of these.
function Tool({ icon: Icon, label, className = "", ...rest }) {
  return (
    <button className={`mb-btn ${className}`} {...rest}>
      <Icon size={18} />
      <span>{label}</span>
    </button>
  );
}

// Pinned to the bottom of the whole app while Manage mode is on (TreeView
// portals it into .manage-slot). Rename works on exactly one item; Delete on
// any number. The file tools only show what applies: Rotate and Flatten while
// exactly one PDF is ticked, Star while only files are ticked (one or many).
export default function ManageBar({
  count,
  fileTools,
  canStar,
  onSelectAll,
  onDeselectAll,
  onRename,
  onRotate,
  onFlatten,
  onStar,
  onProtect,
  onCopy,
  onMove,
  onDelete,
  closing = false,
}) {
  const star = useDropdown();
  const shownCount = useRolling(count);
  // The bar floats over the bottom of the app, so the sidebar keeps its last rows clear of it by
  // padding its bottom (App.css .sidebar) by --manage-h. That is the bar's full height from the
  // moment it opens until it starts closing; the sidebar's padding transition does the easing.
  const barRef = useRef(null);
  useEffect(() => {
    const el = barRef.current;
    const root = document.documentElement.style;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => root.setProperty("--manage-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.setProperty("--manage-h", "0px");
    };
  }, []);
  useEffect(() => {
    if (closing) document.documentElement.style.setProperty("--manage-h", "0px");
  }, [closing]);
  const none = count === 0;
  // Tools that stop applying pop away (.mb-out) rather than vanish.
  const clear = usePresence(!none);
  const files = usePresence(fileTools);
  const starTool = usePresence(canStar);
  const out = (presence) => (presence.closing ? "mb-out" : "");
  const pickStar = (colorId) => {
    onStar(colorId);
    star.setOpen(false);
  };
  return (
    <div className="collapse">
      <div className="collapse-inner">
        <div ref={barRef} className={`manage-bar${closing ? " is-closing" : ""}`}>
          <div className="mb-sel">
            <span className={`mb-pill${none ? " none" : ""}`}>
              {none ? "Select items" : `${shownCount} selected`}
              {clear.present && (
                <button className={`mb-clear ${out(clear)}`} aria-label="Clear selection" onClick={onDeselectAll}>
                  <IconX size={12} />
                </button>
              )}
            </span>
            <button className="mb-link" onClick={onSelectAll}>
              <IconChecks size={14} /> All
            </button>
            <button className="mb-link" onClick={onDeselectAll} disabled={none}>
              <IconSquareOff size={14} /> None
            </button>
          </div>
          {(files.present || starTool.present) && (
            <div className="mb-group" role="group" aria-label="File tools">
              {files.present && <Tool icon={IconRotate2} label="Rotate" className={out(files)} onClick={onRotate} />}
              {files.present && <Tool icon={IconLayersIntersect} label="Flatten" className={out(files)} onClick={onFlatten} />}
              {starTool.present && (
                <span className={`mb-star ${out(starTool)}`} ref={star.ref}>
                  <Tool
                    icon={IconStar}
                    label="Star"
                    className={star.open && !star.closing ? "on" : ""}
                    aria-expanded={star.open && !star.closing}
                    onClick={() => star.setOpen((v) => !v)}
                  />
                  {star.open && (
                    <div className={`star-palette${star.closing ? " is-closing" : ""}`} ref={star.menuRef}>
                      {STAR_COLORS.map((c) => (
                        <button key={c.id} className="star-swatch" data-tip={`${c.label} star`} aria-label={`${c.label} star`} onClick={() => pickStar(c.id)}>
                          <IconStarFilled size={22} style={{ color: c.color }} />
                        </button>
                      ))}
                      <button className="star-swatch" data-tip="Remove star" aria-label="Remove star" onClick={() => pickStar(null)}>
                        <IconStarOff size={22} />
                      </button>
                    </div>
                  )}
                </span>
              )}
              {files.present && <Tool icon={IconLock} label="Protect" className={out(files)} onClick={onProtect} />}
            </div>
          )}
          <span className="mb-spacer" />
          <div className="mb-group plain">
            <Tool icon={IconPencil} label="Rename" onClick={onRename} disabled={count !== 1} />
            <Tool icon={IconCopy} label="Copy" onClick={onCopy} disabled={none} />
            <Tool icon={IconFolderShare} label="Move" onClick={onMove} disabled={none} />
          </div>
          <span className="mb-div" />
          <Tool icon={IconTrash} label="Delete" className="danger" onClick={onDelete} disabled={none} />
        </div>
      </div>
    </div>
  );
}
