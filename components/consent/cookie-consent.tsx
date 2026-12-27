"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { X } from "@phosphor-icons/react";
import {
  DEFAULT_CONSENT,
  getConsentServerSnapshot,
  getConsentSnapshot,
  parseConsentSnapshot,
  subscribeConsent,
  updateGtagConsent,
  writeStoredConsent,
  type ConsentPreferences,
} from "@/lib/consent";

interface CookieConsentContextValue {
  consent: ConsentPreferences;
  hasDecided: boolean;
  openPreferences: () => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue>({
  consent: DEFAULT_CONSENT,
  hasDecided: false,
  openPreferences: () => {},
});

export function useCookieConsent(): CookieConsentContextValue {
  return useContext(CookieConsentContext);
}

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const rawSnapshot = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getConsentServerSnapshot
  );
  const storedConsent = useMemo(
    () => parseConsentSnapshot(rawSnapshot),
    [rawSnapshot]
  );

  const consent = storedConsent ?? DEFAULT_CONSENT;
  const hasDecided = storedConsent !== null;

  const [isPreferencesOpen, setIsPreferencesOpen] = useState(false);
  const [draft, setDraft] = useState<ConsentPreferences>(DEFAULT_CONSENT);

  useEffect(() => {
    if (storedConsent) {
      updateGtagConsent(storedConsent);
    }
  }, [storedConsent]);

  const closePreferences = useCallback(() => {
    setIsPreferencesOpen(false);
  }, []);

  useEffect(() => {
    if (!isPreferencesOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closePreferences();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPreferencesOpen, closePreferences]);

  const savePreferences = useCallback((next: ConsentPreferences) => {
    setDraft(next);
    setIsPreferencesOpen(false);
    writeStoredConsent(next);
    updateGtagConsent(next);
  }, []);

  const openPreferences = useCallback(() => {
    setDraft(consent);
    setIsPreferencesOpen(true);
  }, [consent]);

  const value = useMemo(
    () => ({ consent, hasDecided, openPreferences }),
    [consent, hasDecided, openPreferences]
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
      {isPreferencesOpen && (
        <div
          role="dialog"
          aria-label="Cookie preferences"
          className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-2xl rounded-xl border border-border bg-card p-4 shadow-md sm:p-5"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Cookie preferences
                </p>
                <p className="text-sm leading-5 text-muted-foreground">
                  Instarchiver uses essential storage for your theme and session,
                  plus optional cookies for Google Analytics.
                  See our{" "}
                  <Link
                    href="/privacy"
                    className="rounded-sm font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Privacy Policy
                  </Link>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={closePreferences}
                aria-label="Close cookie preferences"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 rounded-lg border border-border bg-muted/50 p-3">
              <label className="flex cursor-pointer items-start justify-between gap-3 py-1">
                <span className="text-sm">
                  <span className="block font-medium text-foreground">
                    Analytics
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Helps measure aggregate page visits via Google Analytics.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.analytics}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      analytics: e.target.checked,
                    }))
                  }
                  className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-accent"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => savePreferences(draft)}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:mr-auto"
              >
                Save preferences
              </button>

              <button
                type="button"
                onClick={() => savePreferences({ analytics: false })}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Essential only
              </button>
              <button
                type="button"
                onClick={() => savePreferences({ analytics: true })}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-accent px-4 text-sm font-medium text-accent-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                Accept all
              </button>
            </div>
          </div>
        </div>
      )}
    </CookieConsentContext.Provider>
  );
}

export function CookiePreferencesButton({ className }: { className?: string }) {
  const { openPreferences } = useCookieConsent();
  return (
    <button
      type="button"
      onClick={openPreferences}
      className={
        className ??
        "cursor-pointer rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      }
    >
      Cookie preferences
    </button>
  );
}
