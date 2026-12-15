import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDateFromScheduleOrCreatedAt,
  getActiveServiceWeekMonday,
  getServiceWeekInfo,
  resolveOrderWeekTraceability,
} from './weeklyDateUtils';

test('getServiceWeekInfo computes Monday-Friday dates for current weekday and advances on weekends', () => {
  // Monday 14 Dec 2026 -> Semaine du 14 au 18 décembre 2026 (S51)
  const monInfo = getServiceWeekInfo(new Date(2026, 11, 14, 13, 14, 0));
  assert.equal(monInfo.weekKey, '2026-W51');
  assert.equal(monInfo.isoWeekNumber, 51);
  assert.equal(monInfo.rangeLabel, 'Semaine du 14 au 18 décembre 2026');
  assert.equal(monInfo.compactRangeLabel, 'S51 · 14–18 déc. 2026');
  assert.deepEqual(
    monInfo.days.map((d) => `${d.day}:${d.shortDateLabel}:${d.numericDateLabel}`),
    [
      'Lundi:14 déc.:14/12/2026',
      'Mardi:15 déc.:15/12/2026',
      'Mercredi:16 déc.:16/12/2026',
      'Jeudi:17 déc.:17/12/2026',
      'Vendredi:18 déc.:18/12/2026',
    ]
  );

  // Thursday 17 Dec 2026 -> still same week S51
  const thuInfo = getServiceWeekInfo(new Date(2026, 11, 17, 10, 0, 0));
  assert.equal(thuInfo.weekKey, '2026-W51');
  assert.equal(thuInfo.rangeLabel, 'Semaine du 14 au 18 décembre 2026');

  // Saturday 12 Dec 2026 -> advances to upcoming Monday 14 Dec 2026
  const satMonday = getActiveServiceWeekMonday(new Date(2026, 11, 12, 11, 0, 0));
  assert.equal(satMonday.getDate(), 14);
  assert.equal(satMonday.getMonth(), 11);

  // Next week offset (+1 from Mon 14 Dec 2026 -> 21-25 Dec 2026, S52)
  const nextWeek = getServiceWeekInfo(new Date(2026, 11, 14, 13, 14, 0), 1);
  assert.equal(nextWeek.weekKey, '2026-W52');
  assert.equal(nextWeek.rangeLabel, 'Semaine du 21 au 25 décembre 2026');
});

test('getServiceWeekInfo formats cross-month and cross-year week ranges cleanly', () => {
  // Monday 30 Nov 2026 -> 30 nov to 4 dec 2026
  const crossMonth = getServiceWeekInfo(new Date(2026, 10, 30, 9, 0, 0));
  assert.equal(crossMonth.rangeLabel, 'Semaine du 30 novembre au 4 décembre 2026');

  // Monday 28 Dec 2026 -> 28 dec 2026 to 1 jan 2027
  const crossYear = getServiceWeekInfo(new Date(2026, 11, 28, 9, 0, 0));
  assert.equal(crossYear.rangeLabel, 'Semaine du 28 décembre 2026 au 1 janvier 2027');
});

test('resolveOrderWeekTraceability extracts date from scheduleLabel first and falls back to createdAt', () => {
  const fromSchedule = resolveOrderWeekTraceability(
    'Lundi 14/12/2026 · 12h15 – 12h45',
    '2026-12-10T09:00:00.000Z'
  );
  assert.equal(fromSchedule.weekKey, '2026-W51');
  assert.equal(fromSchedule.dateLabel, '14/12/2026');
  assert.equal(fromSchedule.compactLabel, 'S51 · 14–18 déc. 2026');

  const fromCreated = resolveOrderWeekTraceability(
    '12h15 – 12h45',
    '2026-12-07T09:18:00.000Z'
  );
  assert.equal(fromCreated.weekKey, '2026-W50');
  assert.equal(fromCreated.dateLabel, '07/12/2026');
  assert.equal(fromCreated.compactLabel, 'S50 · 7–11 déc. 2026');

  assert.equal(extractDateFromScheduleOrCreatedAt('invalid', ''), null);
});
