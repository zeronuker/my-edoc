import { useEffect, useRef, useState } from "react";
import { animDurationMs } from "./useTransitionAnim.js";

const HOLD_MS = 3000;

// A dot at the top of the screen grows into a pill with the message, holds, then
// shrinks away. Mount it with a new `key` to play it again; `onDone` fires once gone.
export default function LiveAlert({ text, onDone }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const SETTLE_MS = animDurationMs() * 3.2; // the shrink-back transition, see .live-alert in oxygen.css
    const timers = [
      setTimeout(() => setOpen(true), 30),
      setTimeout(() => setOpen(false), 30 + HOLD_MS),
      setTimeout(() => setLeaving(true), 30 + HOLD_MS + SETTLE_MS),
      setTimeout(() => doneRef.current(), 30 + HOLD_MS + SETTLE_MS + animDurationMs()),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <div className={`live-alert${open ? " open" : ""}${leaving ? " is-closing" : ""}`} role="status" aria-live="polite">
      <span className="live-alert-dot" />
      <span className="live-alert-text">{text}</span>
    </div>
  );
}
