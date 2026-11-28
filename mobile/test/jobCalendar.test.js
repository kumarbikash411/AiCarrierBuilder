const test = require('node:test');
const assert = require('node:assert/strict');
const { buildCalendarEvents, localDateKey, validateCalendarRecords } = require('../src/utils/jobCalendar');

test('calendar combines follow-ups and device-saved deadlines in date order', () => {
  const events = buildCalendarEvents([
    { id: 'a', role: 'Developer', company: 'Company', followUpAt: '2026-03-10T09:00:00' },
    { id: 'b', role: 'Analyst', company: 'Company', followUpAt: null },
    { id: 'c', role: 'Invalid', followUpAt: 'not a date' },
  ], [
    { id: 'e', name: 'Exam', sourceName: 'UPSC', deadline: '2026-03-09' },
    { id: 'bad', name: 'Bad date', deadline: '2026-02-31' },
  ]);
  assert.deepEqual(events.map((event) => [event.id, event.date, event.type]), [
    ['exam:e', '2026-03-09', 'deadline'],
    ['application:a', '2026-03-10', 'follow-up'],
  ]);
});

test('exam deadlines retain their calendar day and leap dates are validated', () => {
  const events = buildCalendarEvents([], [
    { id: 'valid', name: 'Exam', deadline: '2028-02-29' },
    { id: 'invalid', name: 'Exam', deadline: '2027-02-29' },
  ]);
  assert.deepEqual(events.map((event) => event.date), ['2028-02-29']);
  assert.equal(localDateKey(new Date(2028, 1, 29, 23, 30)), '2028-02-29');
});

test('follow-ups use the local day across month boundaries and retain same-day events', () => {
  const originalTimezone = process.env.TZ;
  try {
    for (const [timezone, expected] of [['America/Los_Angeles', '2026-02-28'], ['Asia/Kolkata', '2026-03-01']]) {
      process.env.TZ = timezone;
      const events = buildCalendarEvents([{ id: 'a', role: 'Developer', followUpAt: '2026-03-01T00:30:00Z' }], [
        { id: 'e', name: 'Exam', deadline: expected },
      ]);
      assert.deepEqual(events.map((event) => event.date), [expected, expected]);
    }
  } finally {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  }
});

test('malformed source data is rejected instead of crashing the calendar', () => {
  assert.throws(() => validateCalendarRecords(null));
  assert.throws(() => validateCalendarRecords([null]));
  assert.throws(() => validateCalendarRecords([[]]));
  assert.deepEqual(validateCalendarRecords([]), []);
});
