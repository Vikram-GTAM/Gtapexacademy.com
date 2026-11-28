import { useCallback, useEffect, useRef, useState } from "react";
import { getErrorMessage } from "../services/api";

/** Run an async loader on mount / when deps change. Exposes loading + error + reload.
 *  `seed` may return an earlier answer: it is shown at once (no loading state) while the loader refreshes it. */
export function useAsync<T>(loader: () => Promise<T>, deps: unknown[] = [], seed?: () => T | undefined) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const seedRef = useRef(seed);
  seedRef.current = seed;
  const seq = useRef(0);

  const run = useCallback(async (silent = false) => {
    const id = ++seq.current;
    const early = silent ? undefined : seedRef.current?.();
    if (early !== undefined) { setData(early); setLoading(false); silent = true; }
    if (!silent) setLoading(true);
    setError(null);
    try {
      const r = await loaderRef.current();
      if (id === seq.current) setData(r);
    } catch (e) {
      if (id === seq.current) setError(getErrorMessage(e));
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run(); }, deps);
  return { data, loading, error, reload: () => run(true), reloadWithSpinner: () => run(false), setData };
}
