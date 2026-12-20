import { useState } from 'react';
import { AlertCircle, ArrowRight, CheckSquare, FileSpreadsheet, ShieldCheck } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const KIOSK_HERO_IMAGE = '/src/assets/images/kiosk_checkin_desk_1797436928384.jpg';

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Gatepass
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#sync"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Sheets Sync
            </a>
            <a
              href="#permissions"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Permissions
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              {isSigningIn ? 'Connecting…' : 'Connect Sheets'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section
          id="overview"
          className="max-w-7xl mx-auto px-6 lg:px-10 py-12 lg:py-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-teal-800 mb-3">
                Google Sheets Event Check-In Kiosk
              </p>

              <h1
                className="font-display font-bold tracking-tight text-slate-900 text-balance"
                style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.35rem)', lineHeight: 1.08 }}
              >
                Event check-in, synced directly to Google Sheets.
              </h1>

              <p className="mt-5 text-base lg:text-lg text-slate-600 leading-relaxed max-w-xl">
                Turn any guest list spreadsheet into a fast arrival desk. Search
                attendees by name in milliseconds, stamp exact check-in times in
                one click, and watch live attendance totals update across your
                team.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                        aria-hidden="true"
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                        <path fill="none" d="M0 0h48v48H0z" />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Signing in…' : 'Sign in with Google'}
                    </span>
                    <span style={{ display: 'none' }}>Sign in with Google</span>
                  </div>
                </button>
              </div>

              {notice && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 max-w-xl"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                  <span>{notice}</span>
                </div>
              )}

              <p className="mt-6 text-xs text-slate-500 leading-relaxed">
                Uses your Google Sheets directly · Dynamic tab detection · Live arrival timestamps
              </p>
            </div>

            <div className="lg:col-span-6 flex">
              {!imgError ? (
                <div className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <img
                    src={KIOSK_HERO_IMAGE}
                    alt="Minimalist conference check-in tablet kiosk on an oak reception counter"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="w-full h-72 sm:h-96 lg:h-full object-cover"
                  />
                </div>
              ) : (
                <div className="w-full min-h-72 lg:min-h-full rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 via-white to-teal-50 flex flex-col items-center justify-center p-10 text-center">
                  <FileSpreadsheet className="h-12 w-12 text-teal-700 mb-3" aria-hidden="true" />
                  <p className="font-display text-lg font-semibold text-slate-900">
                    Google Sheets Kiosk Desk
                  </p>
                  <p className="mt-1 text-sm text-slate-600 max-w-xs">
                    Sign in with Google to open your event roster or create a new check-in sheet.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Workflow Overview */}
        <section
          id="workflow"
          className="border-t border-slate-200 bg-white py-16"
        >
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl lg:text-3xl font-semibold tracking-tight text-slate-900">
                Built for fast front-desk check-in
              </h2>
              <p className="mt-2.5 text-sm lg:text-base text-slate-600">
                No CSV imports or manual spreadsheet scrolling at the door. Connect a sheet once and check guests in smoothly.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/60">
              <div className="p-6 lg:p-8">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  01. Connect Any Roster Sheet
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Paste any Google Sheets link to pick the exact roster tab, or generate a pre-structured event check-in spreadsheet in one click.
                </p>
              </div>

              <div className="p-6 lg:p-8">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  02. Instant Name Search
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Filter hundreds of guests as you type across full name, email, company, and ticket type. Switch between Roster Table and Kiosk Card view.
                </p>
              </div>

              <div className="p-6 lg:p-8">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  03. One-Click Timestamps
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Marking an attendee arrived writes their status and exact timestamp directly to their Google Sheet row and updates live attendance counters.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Sync & Permissions Details */}
        <section
          id="sync"
          className="border-t border-slate-200 bg-slate-50 py-16"
        >
          <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="border border-slate-200 bg-white rounded-xl p-7 lg:p-8">
              <div className="flex items-center gap-2.5 text-teal-800 mb-3">
                <CheckSquare className="h-5 w-5" aria-hidden="true" />
                <span className="text-sm font-semibold">Live Sheet Synchronization</span>
              </div>
              <h3 className="font-display text-xl font-semibold text-slate-900">
                Automatic tab & column detection
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                Gatepass inspects your spreadsheet metadata to list real tab names instead of assuming Sheet1. It maps columns for Name, Email, Company, Ticket Type, Check-In Status, and Arrival Timestamp automatically.
              </p>
              <div className="mt-5 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <span>Supports walk-in registration</span>
                <span aria-hidden="true">·</span>
                <span>Preserves exact row indices</span>
                <span aria-hidden="true">·</span>
                <span>Tabular attendance counters</span>
              </div>
            </div>

            <div
              id="permissions"
              className="border border-slate-200 bg-white rounded-xl p-7 lg:p-8 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2.5 text-slate-800 mb-3">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  <span className="text-sm font-semibold">Permission & Data Safety</span>
                </div>
                <h3 className="font-display text-xl font-semibold text-slate-900">
                  Your spreadsheets stay in Google Sheets
                </h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                  With your permission, Gatepass reads and updates only the spreadsheet you connect during your active session. Access tokens stay strictly in browser memory, and destructive edits always prompt for confirmation.
                </p>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-900 cursor-pointer disabled:opacity-60"
                >
                  <span>Sign in with Google to get started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Gatepass Event Check-In</span>
          <span>Powered by Google Sheets API</span>
        </div>
      </footer>
    </div>
  );
}
