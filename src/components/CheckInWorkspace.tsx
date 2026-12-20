import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  LayoutGrid,
  List,
  LogOut,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import {
  SheetsApiError,
  SpreadsheetMeta,
  appendAttendeeRow,
  appendCheckInTrackingColumns,
  bulkClearCheckIns,
  readSheetValues,
  updateAttendeeDetails,
  updateCheckInRow,
} from '../services/googleSheets';
import {
  Attendee,
  ColumnMapping,
  SortOption,
  StatusFilter,
  computeAttendanceStats,
  extractDisplayClock,
  filterAndSortAttendees,
  formatArrivalTimestamp,
  parseAttendeeRows,
} from '../utils/sheetsParser';
import { AddAttendeeFormValues, AddAttendeeModal } from './AddAttendeeModal';
import { AttendanceCounters } from './AttendanceCounters';
import { ConfirmActionModal } from './ConfirmActionModal';
import { EditAttendeeModal, EditAttendeeValues } from './EditAttendeeModal';

interface CheckInWorkspaceProps {
  user: User;
  accessToken: string;
  spreadsheetMeta: SpreadsheetMeta;
  activeSheetTitle: string;
  onChangeSheetTitle: (title: string) => void;
  onSwitchSpreadsheet: () => void;
  onAuthExpired: (message?: string) => void;
  onSignOut: () => void;
}

type PendingConfirmation =
  | { type: 'undo_checkin'; attendee: Attendee }
  | { type: 'add_tracking_columns' }
  | { type: 'reset_all_checkins' }
  | { type: 'edit_attendee'; attendee: Attendee; values: EditAttendeeValues };

export function CheckInWorkspace({
  user,
  accessToken,
  spreadsheetMeta,
  activeSheetTitle,
  onChangeSheetTitle,
  onSwitchSpreadsheet,
  onAuthExpired,
  onSignOut,
}: CheckInWorkspaceProps) {
  const [attendees, setAttendees] = useState<Attendee[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({
    name: null,
    firstName: null,
    lastName: null,
    email: null,
    company: null,
    ticketType: null,
    status: null,
    checkedInAt: null,
    notes: null,
  });

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('pending_first');
  const [viewMode, setViewMode] = useState<'kiosk' | 'table'>('kiosk');

  const [busyRowNumbers, setBusyRowNumbers] = useState<Set<number>>(new Set());
  const [showAddModal, setShowAddModal] = useState(false);
  const [addingAttendee, setAddingAttendee] = useState(false);

  const [editingAttendee, setEditingAttendee] = useState<Attendee | null>(null);
  const [confirmation, setConfirmation] = useState<PendingConfirmation | null>(null);
  const [confirmingAction, setConfirmingAction] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadRoster = useCallback(
    async (isBackgroundRefresh = false) => {
      if (isBackgroundRefresh) {
        setSyncing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const values = await readSheetValues(
          accessToken,
          spreadsheetMeta.spreadsheetId,
          activeSheetTitle
        );
        const parsed = parseAttendeeRows(values);
        setAttendees(parsed.attendees);
        setMapping(parsed.mapping);
        setHeaders(parsed.headers);
        setLastSyncedAt(formatArrivalTimestamp(new Date()).displayTime);
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          onAuthExpired('Your Google session expired. Please sign in again to continue.');
          return;
        }
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Unable to load attendees from Google Sheets.'
        );
      } finally {
        setLoading(false);
        setSyncing(false);
      }
    },
    [accessToken, spreadsheetMeta.spreadsheetId, activeSheetTitle, onAuthExpired]
  );

  useEffect(() => {
    loadRoster(false);
  }, [loadRoster]);

  // Keyboard shortcut `/` focuses instant name search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (e.key === '/' && !isInputFocused && !showAddModal && !editingAttendee && !confirmation) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal, editingAttendee, confirmation]);

  const stats = useMemo(() => computeAttendanceStats(attendees), [attendees]);

  const visibleAttendees = useMemo(
    () => filterAndSortAttendees(attendees, searchQuery, statusFilter, sortBy),
    [attendees, searchQuery, statusFilter, sortBy]
  );

  const isCompletelyEmptySheet = !loading && headers.length === 0;
  const missingCheckInColumns =
    !loading &&
    headers.length > 0 &&
    (mapping.status === null || mapping.checkedInAt === null);

  const handleOneClickCheckIn = async (attendee: Attendee) => {
    if (missingCheckInColumns || isCompletelyEmptySheet) {
      setConfirmation({ type: 'add_tracking_columns' });
      return;
    }

    const { sheetValue, displayTime } = formatArrivalTimestamp(new Date());
    setActionFeedback(null);
    setBusyRowNumbers((prev) => new Set(prev).add(attendee.rowNumber));

    try {
      await updateCheckInRow(
        accessToken,
        spreadsheetMeta.spreadsheetId,
        activeSheetTitle,
        attendee.rowNumber,
        mapping,
        'Checked In',
        sheetValue
      );

      setAttendees((prev) =>
        prev.map((row) =>
          row.rowNumber === attendee.rowNumber
            ? {
                ...row,
                checkedIn: true,
                statusText: 'Checked In',
                checkedInAt: sheetValue,
              }
            : row
        )
      );
      setLastSyncedAt(displayTime);
      setActionFeedback({
        type: 'success',
        message: `${attendee.fullName} checked in at ${displayTime}.`,
      });
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onAuthExpired('Your Google session expired. Please sign in again.');
        return;
      }
      setActionFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : `Failed to check in ${attendee.fullName}.`,
      });
    } finally {
      setBusyRowNumbers((prev) => {
        const next = new Set(prev);
        next.delete(attendee.rowNumber);
        return next;
      });
    }
  };

  const handleAddWalkIn = async (values: AddAttendeeFormValues) => {
    setAddingAttendee(true);
    setActionFeedback(null);
    const { sheetValue, displayTime } = formatArrivalTimestamp(new Date());

    try {
      await appendAttendeeRow(
        accessToken,
        spreadsheetMeta.spreadsheetId,
        activeSheetTitle,
        mapping,
        headers.length,
        {
          ...values,
          timestampValue: sheetValue,
        }
      );

      setShowAddModal(false);
      await loadRoster(true);
      setActionFeedback({
        type: 'success',
        message: values.checkInImmediately
          ? `${values.fullName} added and checked in at ${displayTime}.`
          : `${values.fullName} added to the roster.`,
      });
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onAuthExpired('Your Google session expired. Please sign in again.');
        return;
      }
      setActionFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to append attendee row to Google Sheets.',
      });
    } finally {
      setAddingAttendee(false);
    }
  };

  const executeConfirmedAction = async () => {
    if (!confirmation) return;
    setConfirmingAction(true);
    setActionFeedback(null);

    try {
      if (confirmation.type === 'undo_checkin') {
        const { attendee } = confirmation;
        await updateCheckInRow(
          accessToken,
          spreadsheetMeta.spreadsheetId,
          activeSheetTitle,
          attendee.rowNumber,
          mapping,
          'Pending',
          ''
        );
        setAttendees((prev) =>
          prev.map((row) =>
            row.rowNumber === attendee.rowNumber
              ? {
                  ...row,
                  checkedIn: false,
                  statusText: 'Pending',
                  checkedInAt: '',
                }
              : row
          )
        );
        setActionFeedback({
          type: 'success',
          message: `Cleared check-in timestamp for ${attendee.fullName}.`,
        });
      } else if (confirmation.type === 'add_tracking_columns') {
        await appendCheckInTrackingColumns(
          accessToken,
          spreadsheetMeta.spreadsheetId,
          activeSheetTitle,
          headers.length,
          mapping.status === null,
          mapping.checkedInAt === null
        );
        await loadRoster(true);
        setActionFeedback({
          type: 'success',
          message: 'Check-In Status and Checked In At columns added to your sheet.',
        });
      } else if (confirmation.type === 'reset_all_checkins') {
        await bulkClearCheckIns(
          accessToken,
          spreadsheetMeta.spreadsheetId,
          activeSheetTitle,
          attendees,
          mapping
        );
        await loadRoster(true);
        setActionFeedback({
          type: 'success',
          message: 'All check-in statuses and timestamps were reset to Pending.',
        });
      } else if (confirmation.type === 'edit_attendee') {
        const { attendee, values } = confirmation;
        await updateAttendeeDetails(
          accessToken,
          spreadsheetMeta.spreadsheetId,
          activeSheetTitle,
          attendee,
          mapping,
          values
        );
        setEditingAttendee(null);
        await loadRoster(true);
        setActionFeedback({
          type: 'success',
          message: `Updated ${values.fullName} in Google Sheets.`,
        });
      }

      setConfirmation(null);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        onAuthExpired('Your Google session expired. Please sign in again.');
        return;
      }
      setActionFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to update Google Sheets.',
      });
      setConfirmation(null);
    } finally {
      setConfirmingAction(false);
    }
  };

  const confirmationDialogContent = useMemo(() => {
    if (!confirmation) return null;

    if (confirmation.type === 'undo_checkin') {
      return {
        title: `Undo check-in for ${confirmation.attendee.fullName}?`,
        description:
          'This will overwrite the Google Sheet row status back to Pending and clear the recorded arrival timestamp.',
        details: [
          `Row ${confirmation.attendee.rowNumber} in "${activeSheetTitle}"`,
          `Recorded arrival: ${confirmation.attendee.checkedInAt || 'Checked In'}`,
        ],
        confirmLabel: 'Clear Check-In',
        destructive: true,
      };
    }

    if (confirmation.type === 'add_tracking_columns') {
      const colsToAdd: string[] = [];
      if (mapping.status === null) colsToAdd.push('Check-In Status');
      if (mapping.checkedInAt === null) colsToAdd.push('Checked In At');
      return {
        title: 'Add check-in columns to this sheet?',
        description:
          'Your selected tab is missing arrival tracking headers. Confirm to append the required columns to row 1.',
        details: [
          `Sheet tab: "${activeSheetTitle}"`,
          `Columns to add: ${colsToAdd.join(', ')}`,
        ],
        confirmLabel: 'Add Columns',
        destructive: false,
      };
    }

    if (confirmation.type === 'reset_all_checkins') {
      return {
        title: `Reset all ${stats.checkedIn} check-ins?`,
        description:
          'This will clear every arrival timestamp and mark all checked-in attendees back to Pending in Google Sheets.',
        details: [
          `Spreadsheet: ${spreadsheetMeta.title}`,
          `Affected attendees: ${stats.checkedIn} of ${stats.total}`,
        ],
        confirmLabel: 'Reset All Check-Ins',
        destructive: true,
      };
    }

    return {
      title: `Save changes for ${confirmation.values.fullName}?`,
      description:
        'This will overwrite the existing attendee cells in your connected Google Sheet.',
      details: [
        `Row ${confirmation.attendee.rowNumber} in "${activeSheetTitle}"`,
        `Ticket: ${confirmation.values.ticketType}${
          confirmation.values.company ? ` · ${confirmation.values.company}` : ''
        }`,
      ],
      confirmLabel: 'Update Sheet Row',
      destructive: false,
    };
  }, [confirmation, activeSheetTitle, mapping.status, mapping.checkedInAt, stats, spreadsheetMeta.title]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Workspace Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Gatepass
            </span>
            <span className="text-slate-300 shrink-0" aria-hidden="true">
              /
            </span>
            <span className="text-sm font-semibold text-slate-800 truncate max-w-[160px] sm:max-w-[260px]">
              {spreadsheetMeta.title}
            </span>

            {spreadsheetMeta.sheets.length > 1 ? (
              <select
                aria-label="Select sheet tab"
                value={activeSheetTitle}
                onChange={(e) => onChangeSheetTitle(e.target.value)}
                className="hidden md:block rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
              >
                {spreadsheetMeta.sheets.map((tab) => (
                  <option key={tab.sheetId} value={tab.title}>
                    {tab.title}
                  </option>
                ))}
              </select>
            ) : (
              <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap shrink-0">
                ({activeSheetTitle})
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSwitchSpreadsheet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Switch Sheet</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Sign out ${user.email ?? ''}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-10 py-7 space-y-6">
        {/* Toolbar Row */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Attendee Check-In Desk
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>Tab: {activeSheetTitle}</span>
              {lastSyncedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Synced {lastSyncedAt}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <a
                href={spreadsheetMeta.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-teal-800 hover:underline"
              >
                <span>Open Google Sheet</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadRoster(true)}
              disabled={syncing || loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{syncing ? 'Syncing…' : 'Sync Sheet'}</span>
            </button>

            {stats.checkedIn > 0 && !missingCheckInColumns && (
              <button
                type="button"
                onClick={() => setConfirmation({ type: 'reset_all_checkins' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Check-Ins</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Walk-In</span>
            </button>
          </div>
        </div>

        {/* Missing Check-In Columns Banner */}
        {missingCheckInColumns && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                className="h-5 w-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-amber-950">
                  Check-in tracking columns were not found in "{activeSheetTitle}"
                </p>
                <p className="mt-0.5 text-xs text-amber-900">
                  Add "Check-In Status" and "Checked In At" columns to row 1 so arrival timestamps can be saved back to Google Sheets.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmation({ type: 'add_tracking_columns' })}
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              Add Tracking Columns
            </button>
          </div>
        )}

        {/* Action Feedback Banner */}
        {actionFeedback && (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              actionFeedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {actionFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
              )}
              <span>{actionFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Live Attendance Counters */}
        <AttendanceCounters stats={stats} loading={loading} />

        {/* Instant Name Search & Filter Controls */}
        <section
          aria-label="Search and filter attendees"
          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5"
        >
          <div className="relative flex-1 max-w-2xl">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="attendee-search" className="sr-only">
              Instant name search
            </label>
            <input
              ref={searchInputRef}
              id="attendee-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search attendee by name, email, company, or ticket type… (Press /)"
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Segmented Filter Tabs */}
            <div
              role="group"
              aria-label="Filter by check-in status"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70"
            >
              {(
                [
                  { id: 'all', label: `All (${stats.total})` },
                  { id: 'pending', label: `Pending (${stats.pending})` },
                  { id: 'checked_in', label: `Checked In (${stats.checkedIn})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    statusFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Sort attendees"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-teal-700 focus:outline-none"
            >
              <option value="pending_first">Pending First</option>
              <option value="name">Name (A–Z)</option>
              <option value="recent_arrival">Recent Arrivals</option>
              <option value="row">Sheet Row Order</option>
            </select>

            <div
              role="group"
              aria-label="Display layout"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70"
            >
              <button
                type="button"
                onClick={() => setViewMode('kiosk')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'kiosk'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kiosk</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === 'table'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Roster</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main Content Area */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-9">
            {loading ? (
              <div className="border border-slate-200 bg-white rounded-xl divide-y divide-slate-200">
                {[0, 1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="p-4 flex items-center justify-between gap-4 animate-pulse"
                  >
                    <div className="space-y-2">
                      <div className="h-4 w-44 bg-slate-200 rounded" />
                      <div className="h-3 w-64 bg-slate-100 rounded" />
                    </div>
                    <div className="h-9 w-24 bg-slate-200 rounded-lg" />
                  </div>
                ))}
              </div>
            ) : loadError ? (
              <div
                role="alert"
                className="border border-red-200 bg-white rounded-xl p-8 text-center"
              >
                <AlertCircle
                  className="h-8 w-8 text-red-600 mx-auto"
                  aria-hidden="true"
                />
                <h2 className="mt-3 font-display text-lg font-semibold text-slate-900">
                  Could not load Google Sheet
                </h2>
                <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                  {loadError}
                </p>
                <button
                  type="button"
                  onClick={() => loadRoster(false)}
                  className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                  Retry Loading Sheet
                </button>
              </div>
            ) : attendees.length === 0 ? (
              <div className="border border-slate-200 bg-white rounded-xl p-10 text-center">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  No attendees in "{activeSheetTitle}" yet
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                  Add guests directly into your Google Sheet or register your first walk-in attendee from this desk.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  <span>Add First Attendee</span>
                </button>
              </div>
            ) : visibleAttendees.length === 0 ? (
              <div className="border border-slate-200 bg-white rounded-xl p-10 text-center">
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  No matching attendees
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  No guests matched your current search or filter.
                </p>
                <div className="mt-5 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Clear Filters
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="px-4 py-2 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 cursor-pointer"
                  >
                    Add Walk-In
                  </button>
                </div>
              </div>
            ) : viewMode === 'kiosk' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {visibleAttendees.map((attendee) => {
                  const isBusy = busyRowNumbers.has(attendee.rowNumber);
                  return (
                    <article
                      key={attendee.id}
                      className={`border rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                        attendee.checkedIn
                          ? 'border-emerald-200 bg-emerald-50/35'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="font-display text-lg font-semibold text-slate-900 truncate">
                            {attendee.fullName}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600 truncate">
                            {[
                              attendee.ticketType,
                              attendee.company,
                              attendee.email,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          {attendee.notes && (
                            <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                              {attendee.notes}
                            </p>
                          )}
                        </div>

                        <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                          #{attendee.rowNumber}
                        </span>
                      </div>

                      <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          {attendee.checkedIn ? (
                            <>
                              <CheckCircle2
                                className="h-4 w-4 text-emerald-700 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-emerald-800">
                                Checked in
                              </span>
                              {attendee.checkedInAt && (
                                <span className="font-mono text-slate-600 tabular-nums">
                                  · {extractDisplayClock(attendee.checkedInAt)}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <Clock
                                className="h-4 w-4 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="text-slate-600">Pending</span>
                            </>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingAttendee(attendee)}
                            aria-label={`Edit ${attendee.fullName}`}
                            className="p-2 text-slate-500 border border-slate-200 bg-white rounded-lg hover:bg-slate-50 hover:text-slate-800 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>

                          {attendee.checkedIn ? (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmation({
                                  type: 'undo_checkin',
                                  attendee,
                                })
                              }
                              disabled={isBusy}
                              aria-label={`Undo check-in for ${attendee.fullName}`}
                              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                            >
                              Undo
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOneClickCheckIn(attendee)}
                              disabled={isBusy}
                              aria-label={`Check in ${attendee.fullName}`}
                              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                            >
                              {isBusy ? 'Saving…' : 'Check In'}
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="border border-slate-200 bg-white rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-4 w-14">Row</th>
                        <th className="py-3 px-4">Attendee</th>
                        <th className="py-3 px-4">Details</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4">Arrived At</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {visibleAttendees.map((attendee) => {
                        const isBusy = busyRowNumbers.has(attendee.rowNumber);
                        return (
                          <tr
                            key={attendee.id}
                            className="hover:bg-slate-50/80 transition-colors"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-slate-400 tabular-nums">
                              {attendee.rowNumber}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-900">
                                {attendee.fullName}
                              </div>
                              {attendee.email && (
                                <div className="text-xs text-slate-500">
                                  {attendee.email}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              {[attendee.ticketType, attendee.company]
                                .filter(Boolean)
                                .join(' · ') || '—'}
                            </td>
                            <td className="py-3 px-4">
                              {attendee.checkedIn ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Checked In</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                                  <Clock
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Pending</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                              {attendee.checkedIn
                                ? extractDisplayClock(attendee.checkedInAt)
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingAttendee(attendee)}
                                  aria-label={`Edit ${attendee.fullName}`}
                                  className="p-1.5 text-slate-500 border border-slate-200 rounded-md hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                {attendee.checkedIn ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmation({
                                        type: 'undo_checkin',
                                        attendee,
                                      })
                                    }
                                    disabled={isBusy}
                                    aria-label={`Undo check-in for ${attendee.fullName}`}
                                    className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                                  >
                                    Undo
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOneClickCheckIn(attendee)
                                    }
                                    disabled={isBusy}
                                    aria-label={`Check in ${attendee.fullName}`}
                                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                                  >
                                    {isBusy ? 'Saving…' : 'Check In'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Recent Arrivals Sidebar */}
          <aside className="xl:col-span-3 border border-slate-200 bg-white rounded-xl p-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Recent Arrivals
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest check-in timestamps recorded to Google Sheets
            </p>

            {stats.recentArrivals.length === 0 ? (
              <p className="mt-5 py-6 text-center text-xs text-slate-500 border-t border-slate-200">
                No arrivals logged yet.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
                {stats.recentArrivals.map((guest) => (
                  <li
                    key={guest.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {guest.fullName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {guest.ticketType}
                        {guest.company ? ` · ${guest.company}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-emerald-700 tabular-nums shrink-0">
                      {extractDisplayClock(guest.checkedInAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </main>

      <AddAttendeeModal
        open={showAddModal}
        isSubmitting={addingAttendee}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddWalkIn}
      />

      <EditAttendeeModal
        attendee={editingAttendee}
        onClose={() => setEditingAttendee(null)}
        onRequestSave={(attendee, values) =>
          setConfirmation({ type: 'edit_attendee', attendee, values })
        }
      />

      {confirmationDialogContent && (
        <ConfirmActionModal
          open={Boolean(confirmation)}
          title={confirmationDialogContent.title}
          description={confirmationDialogContent.description}
          details={confirmationDialogContent.details}
          confirmLabel={confirmationDialogContent.confirmLabel}
          destructive={confirmationDialogContent.destructive}
          isSubmitting={confirmingAction}
          onConfirm={executeConfirmedAction}
          onCancel={() => {
            if (!confirmingAction) setConfirmation(null);
          }}
        />
      )}
    </div>
  );
}
