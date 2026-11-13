/**
 * Current wall-clock time that re-renders the caller on an interval.
 * Keeps render functions pure (no Date.now() during render) and keeps
 * relative times such as token expiry up to date while a view is open.
 */
export declare function useNow(intervalMs?: number): number;
/** Human-readable time until `expiresAt`, relative to `now`. */
export declare function formatExpiry(expiresAt: number, now: number): string;
//# sourceMappingURL=time.d.ts.map