import { Cookie } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { getConsent, OPEN_SETTINGS, setConsent, type Consent } from "../utils/cookieConsent";

/** Asks once whether the site may remember preferences. Sign-in and security storage stay on either way (essential). */
export function CookieNotice() {
  const [open, setOpen] = useState(() => getConsent() === null);
  useEffect(() => {
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_SETTINGS, reopen);
    return () => window.removeEventListener(OPEN_SETTINGS, reopen);
  }, []);
  if (!open) return null;
  const choose = (c: Consent) => { setConsent(c); setOpen(false); };
  return (
    <div role="dialog" aria-label="Cookie choices" className="fixed bottom-4 left-4 right-24 z-40 sm:right-auto sm:max-w-sm">
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-panel p-4 shadow-lg">
        <Cookie className="mt-0.5 h-5 w-5 shrink-0 text-brand-500" aria-hidden="true" />
        <div className="text-sm text-slate-600">
          <p>
            We use cookies to keep you signed in, and with your OK to remember preferences like light or dark mode. No tracking or ads.{" "}
            <Link to="/cookie-policy" className="font-medium text-brand-600 hover:underline">Cookie policy</Link>
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => choose("accepted")} className="neon-btn rounded-xl px-4 py-1.5 text-sm font-semibold">Accept</button>
            <button type="button" onClick={() => choose("declined")} className="rounded-xl border border-slate-300 px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-white/5">Decline</button>
          </div>
        </div>
      </div>
    </div>
  );
}
