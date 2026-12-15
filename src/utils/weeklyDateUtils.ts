import type { WeekdayKey } from '../data/menuData';

const FRENCH_MONTHS_SHORT = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

const FRENCH_MONTHS_FULL = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

const ORDERED_WEEKDAYS: WeekdayKey[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

export interface WeekDayDateInfo {
  day: WeekdayKey;
  isoDate: string; // YYYY-MM-DD
  shortDateLabel: string; // e.g. "14 déc."
  numericDateLabel: string; // e.g. "14/12/2026"
  fullLabel: string; // e.g. "Lundi 14/12/2026"
}

export interface ServiceWeekInfo {
  weekKey: string; // e.g. "2026-W51"
  isoWeekNumber: number;
  isoWeekYear: number;
  rangeLabel: string; // e.g. "Semaine du 14 au 18 décembre 2026"
  compactRangeLabel: string; // e.g. "S51 · 14–18 déc. 2026"
  days: WeekDayDateInfo[];
}

function toLocalNoonDate(year: number, monthIndex: number, dayOfMonth: number): Date {
  return new Date(year, monthIndex, dayOfMonth, 12, 0, 0, 0);
}

function addDays(date: Date, deltaDays: number): Date {
  return toLocalNoonDate(date.getFullYear(), date.getMonth(), date.getDate() + deltaDays);
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatShortFrenchDate(date: Date): string {
  const day = date.getDate();
  const month = FRENCH_MONTHS_SHORT[date.getMonth()];
  return `${day} ${month}`;
}

export function formatNumericFrenchDate(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getIsoWeekNumberAndYear(date: Date): { week: number; year: number } {
  const utcDate = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utcDate.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { week, year: utcDate.getUTCFullYear() };
}

/**
 * Resolves the Monday of the active service week.
 * Mon-Fri returns the current week's Monday; Sat-Sun advances to the upcoming Monday.
 */
export function getActiveServiceWeekMonday(
  referenceDate: Date = new Date(),
  weekOffset = 0
): Date {
  const normalized = toLocalNoonDate(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const jsDay = normalized.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat

  let diffToMonday: number;
  if (jsDay === 6) {
    diffToMonday = 2; // Saturday -> next Monday
  } else if (jsDay === 0) {
    diffToMonday = 1; // Sunday -> next Monday
  } else {
    diffToMonday = 1 - jsDay; // Mon..Fri -> this week's Monday
  }

  return addDays(normalized, diffToMonday + weekOffset * 7);
}

export function formatWeekRangeLabel(monday: Date, friday: Date): string {
  const startDay = monday.getDate();
  const endDay = friday.getDate();
  const startMonth = FRENCH_MONTHS_FULL[monday.getMonth()];
  const endMonth = FRENCH_MONTHS_FULL[friday.getMonth()];
  const startYear = monday.getFullYear();
  const endYear = friday.getFullYear();

  if (startYear !== endYear) {
    return `Semaine du ${startDay} ${startMonth} ${startYear} au ${endDay} ${endMonth} ${endYear}`;
  }

  if (monday.getMonth() !== friday.getMonth()) {
    return `Semaine du ${startDay} ${startMonth} au ${endDay} ${endMonth} ${endYear}`;
  }

  return `Semaine du ${startDay} au ${endDay} ${endMonth} ${endYear}`;
}

export function formatCompactWeekRangeLabel(
  isoWeekNumber: number,
  monday: Date,
  friday: Date
): string {
  const startDay = monday.getDate();
  const endDay = friday.getDate();
  const startMonth = FRENCH_MONTHS_SHORT[monday.getMonth()];
  const endMonth = FRENCH_MONTHS_SHORT[friday.getMonth()];
  const endYear = friday.getFullYear();

  if (monday.getMonth() !== friday.getMonth()) {
    return `S${pad2(isoWeekNumber)} · ${startDay} ${startMonth} – ${endDay} ${endMonth} ${endYear}`;
  }
  return `S${pad2(isoWeekNumber)} · ${startDay}–${endDay} ${endMonth} ${endYear}`;
}

export function getServiceWeekInfo(
  referenceDate: Date = new Date(),
  weekOffset = 0
): ServiceWeekInfo {
  const monday = getActiveServiceWeekMonday(referenceDate, weekOffset);
  const friday = addDays(monday, 4);
  const { week: isoWeekNumber, year: isoWeekYear } = getIsoWeekNumberAndYear(monday);
  const weekKey = `${isoWeekYear}-W${pad2(isoWeekNumber)}`;

  const days: WeekDayDateInfo[] = ORDERED_WEEKDAYS.map((day, index) => {
    const dayDate = addDays(monday, index);
    const numericDateLabel = formatNumericFrenchDate(dayDate);
    return {
      day,
      isoDate: formatIsoDate(dayDate),
      shortDateLabel: formatShortFrenchDate(dayDate),
      numericDateLabel,
      fullLabel: `${day} ${numericDateLabel}`,
    };
  });

  return {
    weekKey,
    isoWeekNumber,
    isoWeekYear,
    rangeLabel: formatWeekRangeLabel(monday, friday),
    compactRangeLabel: formatCompactWeekRangeLabel(isoWeekNumber, monday, friday),
    days,
  };
}

export function extractDateFromScheduleOrCreatedAt(
  scheduleLabel: string | undefined,
  createdAt: string
): Date | null {
  if (scheduleLabel) {
    const match = scheduleLabel.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (match) {
      const day = Number(match[1]);
      const month = Number(match[2]) - 1;
      const year = Number(match[3]);
      const parsed = toLocalNoonDate(year, month, day);
      if (
        !Number.isNaN(parsed.getTime()) &&
        parsed.getFullYear() === year &&
        parsed.getMonth() === month &&
        parsed.getDate() === day
      ) {
        return parsed;
      }
    }
  }

  if (createdAt) {
    const parsedCreated = new Date(createdAt);
    if (!Number.isNaN(parsedCreated.getTime())) {
      return toLocalNoonDate(
        parsedCreated.getFullYear(),
        parsedCreated.getMonth(),
        parsedCreated.getDate()
      );
    }
  }

  return null;
}

export function resolveOrderWeekTraceability(
  scheduleLabel: string | undefined,
  createdAt: string
): {
  weekKey: string;
  compactLabel: string;
  dateLabel: string;
} {
  const resolvedDate = extractDateFromScheduleOrCreatedAt(scheduleLabel, createdAt);
  if (!resolvedDate) {
    return {
      weekKey: 'unknown',
      compactLabel: 'Semaine non datée',
      dateLabel: '—',
    };
  }

  const jsDay = resolvedDate.getDay();
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = addDays(resolvedDate, diffToMonday);
  const friday = addDays(monday, 4);
  const { week, year } = getIsoWeekNumberAndYear(monday);

  return {
    weekKey: `${year}-W${pad2(week)}`,
    compactLabel: formatCompactWeekRangeLabel(week, monday, friday),
    dateLabel: formatNumericFrenchDate(resolvedDate),
  };
}
