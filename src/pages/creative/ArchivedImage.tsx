import { useEffect, useState } from "react";
import { loadCreativeMediaObjectUrl } from "../../services/creativeMediaApi";

/** Shows an image from the private archive (fetched with the session token, see loadCreativeMediaObjectUrl). */
export function ArchivedImage({ path, alt }: { path: string; alt: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setSrc(null);
    setFailed(false);
    loadCreativeMediaObjectUrl(path)
      .then((url) => {
        if (cancelled) URL.revokeObjectURL(url);
        else {
          objectUrl = url;
          setSrc(url);
        }
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  if (failed) return <div className="creative-media-placeholder" role="img" aria-label={alt}>Image unavailable</div>;
  if (!src) return <div className="creative-media-placeholder" role="img" aria-label={alt} aria-busy="true">Loading…</div>;
  return <img src={src} alt={alt} />;
}
