export interface ColumnMapping {
  name: number | null;
  firstName: number | null;
  lastName: number | null;
  email: number | null;
  company: number | null;
  ticketType: number | null;
  status: number | null;
  checkedInAt: number | null;
  notes: number | null;
}

export interface Attendee {
  id: string;
  rowNumber: number; // 1-based row index in Google Sheets
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  statusText: string;
  checkedIn: boolean;
  checkedInAt: string;
  notes: string;
  rawRow: string[];
}

export interface TicketBreakdownItem {
  ticketType: string;
  total: number;
  checkedIn: number;
}

export interface AttendanceStats {
  total: number;
  checkedIn: number;
  pending: number;
  attendanceRate: number;
  ticketBreakdown: TicketBreakdownItem[];
  recentArrivals: Attendee[];
}

export type StatusFilter = 'all' | 'pending' | 'checked_in';
export type SortOption = 'pending_first' | 'name' | 'recent_arrival' | 'row';

export const DEFAULT_SHEET_HEADERS = [
  'Full Name',
  'Email',
  'Company',
  'Ticket Type',
  'Check-In Status',
  'Checked In At',
  'Notes',
] as const;

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match full Google Sheets URL: https://docs.google.com/spreadsheets/d/{ID}/...
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]{10,})/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  // Match raw spreadsheet ID (no spaces, slashes, or URL schemes)
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function columnIndexToLetter(index: number): string {
  if (index < 0 || !Number.isInteger(index)) {
    throw new Error(`Invalid column index: ${index}`);
  }
  let result = '';
  let current = index;
  while (current >= 0) {
    result = String.fromCharCode((current % 26) + 65) + result;
    current = Math.floor(current / 26) - 1;
  }
  return result;
}

export function escapeSheetTitle(title: string): string {
  const escaped = title.replace(/'/g, "''");
  return `'${escaped}'`;
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function findHeaderIndex(normalizedHeaders: string[], candidates: string[]): number | null {
  // Exact match priority
  for (const candidate of candidates) {
    const exact = normalizedHeaders.findIndex((h) => h === candidate);
    if (exact !== -1) return exact;
  }
  // Substring match fallback
  for (const candidate of candidates) {
    const partial = normalizedHeaders.findIndex((h) => h.includes(candidate));
    if (partial !== -1) return partial;
  }
  return null;
}

export function detectColumns(headers: string[]): ColumnMapping {
  const normalized = headers.map((h) => normalizeHeader(String(h ?? '')));

  const name = findHeaderIndex(normalized, [
    'full name',
    'attendee name',
    'guest name',
    'participant name',
    'name',
    'attendee',
    'guest',
  ]);
  const firstName = findHeaderIndex(normalized, ['first name', 'given name', 'first']);
  const lastName = findHeaderIndex(normalized, ['last name', 'family name', 'surname', 'last']);
  const email = findHeaderIndex(normalized, ['email address', 'e mail', 'email', 'mail']);
  const company = findHeaderIndex(normalized, [
    'company',
    'organization',
    'organisation',
    'affiliation',
    'org',
    'team',
  ]);
  const ticketType = findHeaderIndex(normalized, [
    'ticket type',
    'pass type',
    'registration type',
    'ticket',
    'tier',
    'pass',
    'category',
  ]);
  const status = findHeaderIndex(normalized, [
    'check in status',
    'checkin status',
    'checked in',
    'status',
    'attendance',
    'arrived',
  ]);
  const checkedInAt = findHeaderIndex(normalized, [
    'checked in at',
    'check in time',
    'checkin time',
    'arrival time',
    'arrived at',
    'timestamp',
    'checked at',
  ]);
  const notes = findHeaderIndex(normalized, ['notes', 'note', 'comments', 'dietary', 'remarks']);

  return {
    name,
    firstName,
    lastName,
    email,
    company,
    ticketType,
    status,
    checkedInAt,
    notes,
  };
}

export function isCheckedInValue(rawStatus: string, rawTimestamp: string): boolean {
  if (rawTimestamp.trim().length > 0) {
    return true;
  }
  const normalized = rawStatus.trim().toLowerCase();
  return (
    normalized === 'checked in' ||
    normalized === 'checked-in' ||
    normalized === 'arrived' ||
    normalized === 'present' ||
    normalized === 'yes' ||
    normalized === 'true' ||
    normalized === '1' ||
    normalized === '✓'
  );
}

export function parseAttendeeRows(
  values: string[][],
  overrideMapping?: ColumnMapping
): { attendees: Attendee[]; mapping: ColumnMapping; headers: string[] } {
  if (!values || values.length === 0) {
    return {
      attendees: [],
      mapping: detectColumns([]),
      headers: [],
    };
  }

  const headers = values[0].map((cell) => String(cell ?? '').trim());
  const mapping = overrideMapping ?? detectColumns(headers);
  const attendees: Attendee[] = [];

  for (let i = 1; i < values.length; i += 1) {
    const row = values[i] ?? [];
    const hasAnyContent = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasAnyContent) continue;

    const readCell = (colIdx: number | null): string => {
      if (colIdx === null || colIdx < 0 || colIdx >= row.length) return '';
      return String(row[colIdx] ?? '').trim();
    };

    let fullName = readCell(mapping.name);
    if (!fullName && (mapping.firstName !== null || mapping.lastName !== null)) {
      fullName = [readCell(mapping.firstName), readCell(mapping.lastName)]
        .filter(Boolean)
        .join(' ')
        .trim();
    }
    // Fallback to first non-empty column if sheet has no recognized name header
    if (!fullName) {
      fullName = String(row[0] ?? '').trim() || `Guest Row ${i + 1}`;
    }

    const email = readCell(mapping.email);
    const company = readCell(mapping.company);
    const ticketType = readCell(mapping.ticketType) || 'General';
    const statusText = readCell(mapping.status);
    const checkedInAt = readCell(mapping.checkedInAt);
    const notes = readCell(mapping.notes);
    const checkedIn = isCheckedInValue(statusText, checkedInAt);

    attendees.push({
      id: `row-${i + 1}`,
      rowNumber: i + 1,
      fullName,
      email,
      company,
      ticketType,
      statusText: checkedIn ? statusText || 'Checked In' : statusText || 'Pending',
      checkedIn,
      checkedInAt,
      notes,
      rawRow: row.map((cell) => String(cell ?? '')),
    });
  }

  return { attendees, mapping, headers };
}

export function formatArrivalTimestamp(date: Date = new Date()): {
  sheetValue: string;
  displayTime: string;
} {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());

  return {
    sheetValue: `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`,
    displayTime: `${hours}:${minutes}:${seconds}`,
  };
}

export function extractDisplayClock(timestamp: string): string {
  const trimmed = timestamp.trim();
  if (!trimmed) return '—';
  // Match HH:mm:ss inside "YYYY-MM-DD HH:mm:ss" or ISO string
  const timeMatch = trimmed.match(/(\d{2}:\d{2}:\d{2})/);
  if (timeMatch?.[1]) {
    return timeMatch[1];
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isNaN(parsed)) {
    return formatArrivalTimestamp(new Date(parsed)).displayTime;
  }
  return trimmed;
}

export function computeAttendanceStats(attendees: Attendee[]): AttendanceStats {
  const total = attendees.length;
  let checkedIn = 0;
  const ticketMap = new Map<string, { total: number; checkedIn: number }>();

  for (const attendee of attendees) {
    if (attendee.checkedIn) {
      checkedIn += 1;
    }
    const label = attendee.ticketType.trim() || 'General';
    const current = ticketMap.get(label) ?? { total: 0, checkedIn: 0 };
    current.total += 1;
    if (attendee.checkedIn) {
      current.checkedIn += 1;
    }
    ticketMap.set(label, current);
  }

  const pending = total - checkedIn;
  const attendanceRate = total === 0 ? 0 : Math.round((checkedIn / total) * 100);

  const ticketBreakdown: TicketBreakdownItem[] = Array.from(ticketMap.entries())
    .map(([ticketType, counts]) => ({
      ticketType,
      total: counts.total,
      checkedIn: counts.checkedIn,
    }))
    .sort((a, b) => b.total - a.total || a.ticketType.localeCompare(b.ticketType));

  const recentArrivals = attendees
    .filter((a) => a.checkedIn)
    .sort((a, b) => {
      const cmp = b.checkedInAt.localeCompare(a.checkedInAt);
      if (cmp !== 0) return cmp;
      return b.rowNumber - a.rowNumber;
    })
    .slice(0, 6);

  return {
    total,
    checkedIn,
    pending,
    attendanceRate,
    ticketBreakdown,
    recentArrivals,
  };
}

export function filterAndSortAttendees(
  attendees: Attendee[],
  query: string,
  statusFilter: StatusFilter,
  sortBy: SortOption
): Attendee[] {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = attendees.filter((attendee) => {
    if (statusFilter === 'pending' && attendee.checkedIn) return false;
    if (statusFilter === 'checked_in' && !attendee.checkedIn) return false;

    if (tokens.length === 0) return true;

    const haystack = [
      attendee.fullName,
      attendee.email,
      attendee.company,
      attendee.ticketType,
      attendee.notes,
    ]
      .join(' ')
      .toLowerCase();

    return tokens.every((token) => haystack.includes(token));
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'pending_first') {
      if (a.checkedIn !== b.checkedIn) return a.checkedIn ? 1 : -1;
      return a.fullName.localeCompare(b.fullName);
    }
    if (sortBy === 'recent_arrival') {
      if (a.checkedIn !== b.checkedIn) return a.checkedIn ? -1 : 1;
      const timeCmp = b.checkedInAt.localeCompare(a.checkedInAt);
      if (timeCmp !== 0) return timeCmp;
      return a.fullName.localeCompare(b.fullName);
    }
    if (sortBy === 'row') {
      return a.rowNumber - b.rowNumber;
    }
    return a.fullName.localeCompare(b.fullName);
  });

  return sorted;
}
