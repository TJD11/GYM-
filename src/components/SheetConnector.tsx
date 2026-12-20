import { FormEvent, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  FilePlus2,
  FileSpreadsheet,
  LogOut,
  Search,
} from 'lucide-react';
import {
  SheetsApiError,
  SpreadsheetMeta,
  createEventSpreadsheet,
  getSpreadsheetMetadata,
} from '../services/googleSheets';
import { extractSpreadsheetId } from '../utils/sheetsParser';

export interface ConnectedSheetSelection {
  meta: SpreadsheetMeta;
  sheetTitle: string;
}

interface SheetConnectorProps {
  user: User;
  accessToken: string;
  onSelectSheet: (selection: ConnectedSheetSelection) => void;
  onAuthExpired: (message?: string) => void;
  onSignOut: () => void;
}

export function SheetConnector({
  user,
  accessToken,
  onSelectSheet,
  onAuthExpired,
  onSignOut,
}: SheetConnectorProps) {
  const [sheetInput, setSheetInput] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [inspectedMeta, setInspectedMeta] = useState<SpreadsheetMeta | null>(null);
  const [selectedTab, setSelectedTab] = useState('');
  const [connectError, setConnectError] = useState<string | null>(null);

  const [newEventTitle, setNewEventTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const handleInspectSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setConnectError(null);

    const parsedId = extractSpreadsheetId(sheetInput);
    if (!parsedId) {
      setConnectError(
        'Enter a valid Google Sheets URL (https://docs.google.com/spreadsheets/d/...) or Spreadsheet ID.'
      );
      return;
    }

    setInspecting(true);
    try {
      const meta = await getSpreadsheetMetadata(accessToken, parsedId);
      if (meta.sheets.length === 0) {
        setConnectError('This spreadsheet does not contain any sheet tabs.');
        return;
      }
      setInspectedMeta(meta);
      setSelectedTab(meta.sheets[0].title);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onAuthExpired('Your Google session expired. Please sign in again to continue.');
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : 'Could not open this spreadsheet. Verify that you have edit access.';
      setConnectError(message);
    } finally {
      setInspecting(false);
    }
  };

  const handleOpenInspected = () => {
    if (!inspectedMeta || !selectedTab) return;
    onSelectSheet({ meta: inspectedMeta, sheetTitle: selectedTab });
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    const trimmed = newEventTitle.trim();
    if (!trimmed) {
      setCreateError('Please enter an event name for your new check-in sheet.');
      return;
    }

    setCreating(true);
    try {
      const meta = await createEventSpreadsheet(accessToken, trimmed);
      const firstTab = meta.sheets[0]?.title ?? 'Attendees';
      onSelectSheet({ meta, sheetTitle: firstTab });
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onAuthExpired('Your Google session expired. Please sign in again to continue.');
        return;
      }
      setCreateError(
        err instanceof Error
          ? err.message
          : 'Unable to create a new Google Sheet right now.'
      );
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Gatepass
            </span>
            <span className="text-slate-300" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-medium text-slate-600 truncate">
              Connect Google Sheet
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500 truncate max-w-[220px]">
              {user.email ?? user.displayName ?? 'Signed in'}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 lg:px-10 py-12">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Choose an attendee spreadsheet
          </h1>
          <p className="mt-2.5 text-sm lg:text-base text-slate-600 leading-relaxed">
            Connect an existing Google Sheets roster by URL or ID, or create a brand-new check-in spreadsheet ready for walk-in guests and imported attendees.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Existing Sheet Card */}
          <section className="border border-slate-200 bg-white rounded-xl p-6 lg:p-7">
            <div className="flex items-center gap-2.5 text-slate-900">
              <FileSpreadsheet className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                Connect Existing Google Sheet
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Paste the URL or ID of a spreadsheet you have edit access to. We will inspect its tabs automatically.
            </p>

            <form onSubmit={handleInspectSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="sheet-url-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Google Sheets URL or Spreadsheet ID
                </label>
                <input
                  id="sheet-url-input"
                  type="text"
                  value={sheetInput}
                  onChange={(e) => {
                    setSheetInput(e.target.value);
                    setConnectError(null);
                  }}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              {connectError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{connectError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={inspecting}
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{inspecting ? 'Inspecting Tabs…' : 'Load Sheet Tabs'}</span>
              </button>
            </form>

            {inspectedMeta && (
              <div className="mt-6 pt-5 border-t border-slate-200 space-y-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">Found Spreadsheet</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {inspectedMeta.title}
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="sheet-tab-select"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Select Roster Tab
                  </label>
                  <select
                    id="sheet-tab-select"
                    value={selectedTab}
                    onChange={(e) => setSelectedTab(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                  >
                    {inspectedMeta.sheets.map((tab) => (
                      <option key={tab.sheetId} value={tab.title}>
                        {tab.title}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleOpenInspected}
                  className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Open Check-In Kiosk</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </section>

          {/* Create New Event Sheet Card */}
          <section className="border border-slate-200 bg-white rounded-xl p-6 lg:p-7">
            <div className="flex items-center gap-2.5 text-slate-900">
              <FilePlus2 className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">
                Create New Event Sheet
              </h2>
            </div>
            <p className="mt-1.5 text-sm text-slate-600">
              Generate a fresh Google Sheet in your Drive with ready-to-use roster columns and frozen headers.
            </p>

            <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-event-title"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Event Name
                </label>
                <input
                  id="new-event-title"
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => {
                    setNewEventTitle(e.target.value);
                    setCreateError(null);
                  }}
                  placeholder="e.g. Annual Product Summit 2026"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">Included Columns</p>
                <p>
                  Full Name · Email · Company · Ticket Type · Check-In Status · Checked In At · Notes
                </p>
              </div>

              {createError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{createError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>{creating ? 'Creating Sheet…' : 'Create & Open Roster'}</span>
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
