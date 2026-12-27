import { useCallback, useState } from "react";

/**
 * Small reload counter used by data modules to re-trigger fetch effects
 * after mutations (create/update/verify/...).
 */
export function useReload(): [number, () => void] {
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return [version, reload];
}
