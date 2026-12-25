import type { AdminSession } from "@/shared/api/contract-models";

/** So long before the end the admin is warned. */
export const WARNING_LEAD_MS = 2 * 60_000;

type SessionClock = { idleLimitMs: number; latestEndMs: number; lastRequestMs: number };

let runningClock: SessionClock | null = null;
const changeListeners = new Set<() => void>();

function replaceClock(newClock: SessionClock | null) {
  runningClock = newClock;
  for (const notifyListener of changeListeners) notifyListener();
}

/**
 * Follows when the session ends, without asking the API: asking would keep the
 * session alive. The API sends durations, as the clock of this computer may be wrong.
 */
export function startSessionClock(adminSession: AdminSession) {
  const currentMs = Date.now();
  replaceClock({
    idleLimitMs: adminSession.idle_limit_seconds * 1000,
    latestEndMs: currentMs + adminSession.latest_end_in_seconds * 1000,
    lastRequestMs: currentMs,
  });
}

export function stopSessionClock() {
  replaceClock(null);
}

/** Every request to the admin area starts the idle time again, also one from another tab. */
export function noteAdminRequest() {
  if (runningClock !== null) replaceClock({ ...runningClock, lastRequestMs: Date.now() });
}

export type SessionEnd = { endMs: number; canBeMoved: boolean };

/** When the session ends if nothing happens, and whether a request would move the end by enough to matter. */
export function readSessionEnd(): SessionEnd | null {
  if (runningClock === null) return null;
  const { idleLimitMs, latestEndMs, lastRequestMs } = runningClock;
  const idleEndMs = lastRequestMs + idleLimitMs;
  return {
    endMs: Math.min(idleEndMs, latestEndMs),
    canBeMoved: latestEndMs - idleEndMs > WARNING_LEAD_MS,
  };
}

export function watchSessionClock(notifyListener: () => void) {
  changeListeners.add(notifyListener);
  return () => {
    changeListeners.delete(notifyListener);
  };
}
