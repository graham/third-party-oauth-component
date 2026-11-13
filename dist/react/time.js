import { useEffect, useState } from "react";
/**
 * Current wall-clock time that re-renders the caller on an interval.
 * Keeps render functions pure (no Date.now() during render) and keeps
 * relative times such as token expiry up to date while a view is open.
 */
export function useNow(intervalMs = 30_000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(id);
    }, [intervalMs]);
    return now;
}
/** Human-readable time until `expiresAt`, relative to `now`. */
export function formatExpiry(expiresAt, now) {
    const diff = expiresAt - now;
    if (diff < 0)
        return "Expired";
    if (diff < 60_000)
        return "< 1 min";
    if (diff < 3600_000)
        return `${Math.round(diff / 60_000)} min`;
    if (diff < 86400_000)
        return `${Math.round(diff / 3600_000)} hr`;
    return `${Math.round(diff / 86400_000)} days`;
}
//# sourceMappingURL=time.js.map