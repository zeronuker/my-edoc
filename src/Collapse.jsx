import { usePresence } from "./usePresence.js";

// Grows open and shrinks shut (App.css .collapse); its children stay mounted while it shuts.
export default function Collapse({ open, children }) {
  const { present, closing } = usePresence(open);
  if (!present) return null;
  return (
    <div className={`collapse${closing ? " is-closing" : ""}`}>
      <div className="collapse-inner">{children}</div>
    </div>
  );
}
