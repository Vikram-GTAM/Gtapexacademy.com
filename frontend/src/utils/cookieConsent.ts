// The visitor's cookie choice. "accepted" lets the site remember preferences (like the theme) across visits;
// "declined" keeps only what sign-in and security need, and preferences last until the browser is closed.
// Remembering the choice itself is essential storage, so it is always kept.
export type Consent = "accepted" | "declined";

const KEY = "gt-cookie-consent";
const PREFERENCES = ["theme"];  // localStorage keys that are preferences rather than essential
export const OPEN_SETTINGS = "gt-cookie-settings";

export function getConsent(): Consent | null {
  try { const v = localStorage.getItem(KEY); return v === "accepted" || v === "declined" ? v : null; } catch { return null; }
}

export function setConsent(c: Consent) {
  try {
    localStorage.setItem(KEY, c);
    // Declining moves saved preferences to this browser session only, so they are forgotten when it closes;
    // accepting moves them the other way so they are kept.
    const [from, to] = c === "declined" ? [localStorage, sessionStorage] : [sessionStorage, localStorage];
    for (const k of PREFERENCES) {
      const v = from.getItem(k);
      if (v !== null) { to.setItem(k, v); from.removeItem(k); }
    }
  } catch { /* storage blocked: nothing is being stored anyway */ }
}

/** Where a preference may be saved under the current choice. */
export const preferenceStore = (): Storage => (getConsent() === "accepted" ? localStorage : sessionStorage);

/** Reopens the cookie banner (footer "Cookie settings" link and the cookie policy page). */
export const openCookieSettings = () => window.dispatchEvent(new Event(OPEN_SETTINGS));
