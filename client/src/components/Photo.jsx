import { useState } from "react";

// Remote photos (https://...) load from their web address; local ones live in /public (e.g. photos/x.jpg).
export const photoUrl = (src) =>
  /^https?:\/\//.test(src) ? src : `${import.meta.env.BASE_URL}${String(src).replace(/^\//, "")}`;

// Shows a photo. If it cannot load, `fallback` (for example the drawn room) is shown instead,
// and `onFail` lets a parent hide the empty slot, so no broken-image icon is ever visible.
export default function Photo({ src, alt, fallback = null, className, loading = "lazy", onFail }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return fallback;
  return (
    <img
      className={className}
      src={photoUrl(src)}
      alt={alt || ""}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => {
        setFailed(true);
        onFail?.();
      }}
    />
  );
}
