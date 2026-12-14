import { type Dispatch, type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

export type Resource<T> = {
  data: T | undefined;
  error: string;
  loading: boolean;
  /** True when loading has taken longer than `slowAfterMs` (e.g. a sleeping API waking up). */
  slow: boolean;
  reload: () => void;
  setData: Dispatch<SetStateAction<T | undefined>>;
};

/**
 * Loads one independent piece of data with its own loading, slow, error and retry state,
 * so one failing request never blocks the rest of a page.
 */
export function useResource<T>(load: () => Promise<T>, { timeoutMs = 45_000, slowAfterMs = 3_500 } = {}): Resource<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setSlow(false);
    const slowTimer = window.setTimeout(() => active && setSlow(true), slowAfterMs);
    const timeout = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("This is taking longer than expected.")), timeoutMs));
    Promise.race([loadRef.current(), timeout])
      .then((value) => { if (active) setData(value); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Something went wrong."); })
      .finally(() => {
        window.clearTimeout(slowTimer);
        if (active) { setLoading(false); setSlow(false); }
      });
    return () => { active = false; window.clearTimeout(slowTimer); };
  }, [attempt, timeoutMs, slowAfterMs]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { data, error, loading, slow, reload, setData };
}
