import test from 'node:test';
import assert from 'node:assert/strict';
import {
  columnIndexToLetter,
  computeAttendanceStats,
  detectColumns,
  escapeSheetTitle,
  extractDisplayClock,
  extractSpreadsheetId,
  filterAndSortAttendees,
  formatArrivalTimestamp,
  parseAttendeeRows,
} from './sheetsParser';

test('extractSpreadsheetId parses Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId(
      'https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'
    ),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('https://example.com/not-a-sheet'), null);
  assert.equal(extractSpreadsheetId('   '), null);
});

test('columnIndexToLetter converts 0-based indices to A1 letters', () => {
  assert.equal(columnIndexToLetter(0), 'A');
  assert.equal(columnIndexToLetter(25), 'Z');
  assert.equal(columnIndexToLetter(26), 'AA');
  assert.equal(columnIndexToLetter(27), 'AB');
  assert.equal(columnIndexToLetter(51), 'AZ');
});

test('escapeSheetTitle wraps and escapes single quotes safely', () => {
  assert.equal(escapeSheetTitle('Attendees'), "'Attendees'");
  assert.equal(escapeSheetTitle("Founder's Summit"), "'Founder''s Summit'");
});

test('detectColumns maps flexible header variations', () => {
  const mapping = detectColumns([
    'First Name',
    'Last Name',
    'Email Address',
    'Organization',
    'Pass Tier',
    'Checked In',
    'Arrival Time',
    'Dietary Notes',
  ]);
  assert.equal(mapping.firstName, 0);
  assert.equal(mapping.lastName, 1);
  assert.equal(mapping.email, 2);
  assert.equal(mapping.company, 3);
  assert.equal(mapping.ticketType, 4);
  assert.equal(mapping.status, 5);
  assert.equal(mapping.checkedInAt, 6);
  assert.equal(mapping.notes, 7);
});

test('parseAttendeeRows preserves exact 1-based sheet row numbers across blank rows', () => {
  const rows = [
    ['Full Name', 'Email', 'Company', 'Ticket Type', 'Check-In Status', 'Checked In At'],
    ['Ada Lovelace', 'ada@analytical.io', 'Analytical Co', 'VIP', 'Checked In', '2026-12-16 08:15:00'],
    ['', '', '', '', '', ''],
    ['Grace Hopper', 'grace@navy.mil', 'Compiler Lab', 'Speaker', '', ''],
  ];

  const { attendees } = parseAttendeeRows(rows);
  assert.equal(attendees.length, 2);
  assert.equal(attendees[0].rowNumber, 2);
  assert.equal(attendees[0].checkedIn, true);
  assert.equal(attendees[1].rowNumber, 4);
  assert.equal(attendees[1].checkedIn, false);
  assert.equal(attendees[1].fullName, 'Grace Hopper');
});

test('computeAttendanceStats calculates live counters, breakdown, and recent arrivals', () => {
  const { attendees } = parseAttendeeRows([
    ['Full Name', 'Ticket Type', 'Check-In Status', 'Checked In At'],
    ['Alice Chen', 'VIP', 'Checked In', '2026-12-16 08:10:00'],
    ['Bob Diaz', 'General', 'Pending', ''],
    ['Carol Evans', 'VIP', 'Checked In', '2026-12-16 08:25:00'],
    ['Dan Patel', 'General', '', ''],
  ]);

  const stats = computeAttendanceStats(attendees);
  assert.equal(stats.total, 4);
  assert.equal(stats.checkedIn, 2);
  assert.equal(stats.pending, 2);
  assert.equal(stats.attendanceRate, 50);
  assert.equal(stats.ticketBreakdown.length, 2);
  assert.equal(stats.recentArrivals[0].fullName, 'Carol Evans');
  assert.equal(stats.recentArrivals[1].fullName, 'Alice Chen');
});

test('filterAndSortAttendees supports multi-token instant search and pending-first sorting', () => {
  const { attendees } = parseAttendeeRows([
    ['Full Name', 'Company', 'Ticket Type', 'Check-In Status', 'Checked In At'],
    ['Alice Chen', 'Northstar', 'VIP', 'Checked In', '2026-12-16 08:10:00'],
    ['Bob Diaz', 'Acme Lab', 'General', 'Pending', ''],
    ['Alice Park', 'Acme Lab', 'Speaker', 'Pending', ''],
  ]);

  const multiToken = filterAndSortAttendees(attendees, 'alice acme', 'all', 'name');
  assert.equal(multiToken.length, 1);
  assert.equal(multiToken[0].fullName, 'Alice Park');

  const pendingFirst = filterAndSortAttendees(attendees, '', 'all', 'pending_first');
  assert.deepEqual(
    pendingFirst.map((a) => a.fullName),
    ['Alice Park', 'Bob Diaz', 'Alice Chen']
  );

  const onlyCheckedIn = filterAndSortAttendees(attendees, '', 'checked_in', 'name');
  assert.equal(onlyCheckedIn.length, 1);
  assert.equal(onlyCheckedIn[0].fullName, 'Alice Chen');
});

test('formatArrivalTimestamp and extractDisplayClock format timestamps consistently', () => {
  const sampleDate = new Date(2026, 11, 16, 9, 4, 7);
  const formatted = formatArrivalTimestamp(sampleDate);
  assert.equal(formatted.sheetValue, '2026-12-16 09:04:07');
  assert.equal(formatted.displayTime, '09:04:07');
  assert.equal(extractDisplayClock('2026-12-16 09:04:07'), '09:04:07');
  assert.equal(extractDisplayClock(''), '—');
});
