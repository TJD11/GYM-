import {
  Attendee,
  ColumnMapping,
  DEFAULT_SHEET_HEADERS,
  columnIndexToLetter,
  escapeSheetTitle,
} from '../utils/sheetsParser';

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMeta {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheets: SheetTabMeta[];
}

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Google Sheets request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new SheetsApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMeta> {
  const fields =
    'spreadsheetId,spreadsheetUrl,properties.title,sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))';
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=${encodeURIComponent(fields)}`;

  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(url, accessToken);

  const sheets: SheetTabMeta[] = (data.sheets ?? []).map((s, idx) => ({
    sheetId: s.properties?.sheetId ?? idx,
    title: s.properties?.title ?? `Tab ${idx + 1}`,
    rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
    columnCount: s.properties?.gridProperties?.columnCount ?? 26,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    sheets,
  };
}

export async function readSheetValues(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string
): Promise<string[][]> {
  const range = `${escapeSheetTitle(sheetTitle)}!A1:Z2500`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?majorDimension=ROWS`;

  const data = await sheetsFetch<{ values?: string[][] }>(url, accessToken);
  return data.values ?? [];
}

export async function createEventSpreadsheet(
  accessToken: string,
  eventTitle: string
): Promise<SpreadsheetMeta> {
  const trimmedTitle = eventTitle.trim() || 'Event Check-In Roster';
  const createUrl = 'https://sheets.googleapis.com/v4/spreadsheets';

  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(createUrl, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: trimmedTitle },
      sheets: [
        {
          properties: {
            title: 'Attendees',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  // Write clean roster header row
  const headerRange = `'Attendees'!A1:${columnIndexToLetter(
    DEFAULT_SHEET_HEADERS.length - 1
  )}1`;
  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    created.spreadsheetId
  )}/values/${encodeURIComponent(headerRange)}?valueInputOption=USER_ENTERED`;

  await sheetsFetch(updateUrl, accessToken, {
    method: 'PUT',
    body: JSON.stringify({
      range: headerRange,
      majorDimension: 'ROWS',
      values: [[...DEFAULT_SHEET_HEADERS]],
    }),
  });

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties?.title ?? trimmedTitle,
    spreadsheetUrl:
      created.spreadsheetUrl ??
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    sheets: [
      {
        sheetId: created.sheets?.[0]?.properties?.sheetId ?? 0,
        title: created.sheets?.[0]?.properties?.title ?? 'Attendees',
        rowCount: 1000,
        columnCount: 26,
      },
    ],
  };
}

export async function updateCheckInRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  rowNumber: number,
  mapping: ColumnMapping,
  statusValue: string,
  timestampValue: string
): Promise<void> {
  const escapedSheet = escapeSheetTitle(sheetTitle);
  const data: Array<{ range: string; values: string[][] }> = [];

  if (mapping.status !== null) {
    const col = columnIndexToLetter(mapping.status);
    data.push({
      range: `${escapedSheet}!${col}${rowNumber}`,
      values: [[statusValue]],
    });
  }

  if (mapping.checkedInAt !== null) {
    const col = columnIndexToLetter(mapping.checkedInAt);
    data.push({
      range: `${escapedSheet}!${col}${rowNumber}`,
      values: [[timestampValue]],
    });
  }

  if (data.length === 0) {
    throw new Error(
      'This sheet does not have Check-In Status or Checked In At columns yet.'
    );
  }

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;

  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });
}

export async function appendCheckInTrackingColumns(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  existingHeaderCount: number,
  addStatus: boolean,
  addTimestamp: boolean
): Promise<void> {
  const newHeaders: string[] = [];
  if (addStatus) newHeaders.push('Check-In Status');
  if (addTimestamp) newHeaders.push('Checked In At');
  if (newHeaders.length === 0) return;

  const startCol = columnIndexToLetter(existingHeaderCount);
  const endCol = columnIndexToLetter(existingHeaderCount + newHeaders.length - 1);
  const range = `${escapeSheetTitle(sheetTitle)}!${startCol}1:${endCol}1`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;

  await sheetsFetch(url, accessToken, {
    method: 'PUT',
    body: JSON.stringify({
      range,
      majorDimension: 'ROWS',
      values: [newHeaders],
    }),
  });
}

export interface WalkInInput {
  fullName: string;
  email: string;
  company: string;
  ticketType: string;
  notes: string;
  checkInImmediately: boolean;
  timestampValue: string;
}

export async function appendAttendeeRow(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  mapping: ColumnMapping,
  headerCount: number,
  input: WalkInInput
): Promise<void> {
  const width = Math.max(headerCount, 7);
  const rowValues = Array.from({ length: width }, () => '');

  const setIfPresent = (colIdx: number | null, value: string) => {
    if (colIdx !== null && colIdx >= 0 && colIdx < rowValues.length) {
      rowValues[colIdx] = value;
    }
  };

  if (mapping.name !== null) {
    setIfPresent(mapping.name, input.fullName.trim());
  } else if (mapping.firstName !== null || mapping.lastName !== null) {
    const parts = input.fullName.trim().split(/\s+/);
    const first = parts[0] ?? '';
    const last = parts.slice(1).join(' ');
    setIfPresent(mapping.firstName, first);
    setIfPresent(mapping.lastName, last);
  } else {
    rowValues[0] = input.fullName.trim();
  }

  setIfPresent(mapping.email, input.email.trim());
  setIfPresent(mapping.company, input.company.trim());
  setIfPresent(mapping.ticketType, input.ticketType.trim() || 'Walk-In');
  setIfPresent(
    mapping.status,
    input.checkInImmediately ? 'Checked In' : 'Pending'
  );
  setIfPresent(
    mapping.checkedInAt,
    input.checkInImmediately ? input.timestampValue : ''
  );
  setIfPresent(mapping.notes, input.notes.trim());

  const range = `${escapeSheetTitle(sheetTitle)}!A:${columnIndexToLetter(
    width - 1
  )}`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values/${encodeURIComponent(
    range
  )}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      majorDimension: 'ROWS',
      values: [rowValues],
    }),
  });
}

export async function updateAttendeeDetails(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  attendee: Attendee,
  mapping: ColumnMapping,
  updates: {
    fullName: string;
    email: string;
    company: string;
    ticketType: string;
    notes: string;
  }
): Promise<void> {
  const escapedSheet = escapeSheetTitle(sheetTitle);
  const data: Array<{ range: string; values: string[][] }> = [];

  const pushCell = (colIdx: number | null, value: string) => {
    if (colIdx !== null && colIdx >= 0) {
      data.push({
        range: `${escapedSheet}!${columnIndexToLetter(colIdx)}${attendee.rowNumber}`,
        values: [[value]],
      });
    }
  };

  if (mapping.name !== null) {
    pushCell(mapping.name, updates.fullName.trim());
  } else if (mapping.firstName !== null || mapping.lastName !== null) {
    const parts = updates.fullName.trim().split(/\s+/);
    pushCell(mapping.firstName, parts[0] ?? '');
    pushCell(mapping.lastName, parts.slice(1).join(' '));
  }

  pushCell(mapping.email, updates.email.trim());
  pushCell(mapping.company, updates.company.trim());
  pushCell(mapping.ticketType, updates.ticketType.trim());
  pushCell(mapping.notes, updates.notes.trim());

  if (data.length === 0) return;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;

  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });
}

export async function bulkClearCheckIns(
  accessToken: string,
  spreadsheetId: string,
  sheetTitle: string,
  attendees: Attendee[],
  mapping: ColumnMapping
): Promise<void> {
  const escapedSheet = escapeSheetTitle(sheetTitle);
  const data: Array<{ range: string; values: string[][] }> = [];

  for (const attendee of attendees) {
    if (!attendee.checkedIn) continue;
    if (mapping.status !== null) {
      data.push({
        range: `${escapedSheet}!${columnIndexToLetter(mapping.status)}${attendee.rowNumber}`,
        values: [['Pending']],
      });
    }
    if (mapping.checkedInAt !== null) {
      data.push({
        range: `${escapedSheet}!${columnIndexToLetter(mapping.checkedInAt)}${attendee.rowNumber}`,
        values: [['']],
      });
    }
  }

  if (data.length === 0) return;

  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}/values:batchUpdate`;

  await sheetsFetch(url, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data,
    }),
  });
}
