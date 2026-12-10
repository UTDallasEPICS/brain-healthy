import type { RECURRENCES } from '../db/schema'

export type Recurrence = (typeof RECURRENCES)[number]

// Periods follow campus-local time. Computing them in UTC would roll a daily
// quest over at 6–7pm in Dallas, which students would see as a bug.
export const CAMPUS_TIME_ZONE = 'America/Chicago'

const campusDateFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: CAMPUS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const pad = (n: number) => String(n).padStart(2, '0')

/** The calendar date on campus at `now`. */
function campusDate(now: Date) {
  const parts = Object.fromEntries(
    campusDateFormat.formatToParts(now).map((part) => [part.type, part.value])
  )
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) }
}

/** ISO 8601 week (weeks start Monday; week 1 contains the year's first Thursday). */
function isoWeek(year: number, month: number, day: number) {
  // Plain calendar arithmetic on a UTC date — no time zone involved past this point.
  const date = new Date(Date.UTC(year, month - 1, day))
  const weekday = date.getUTCDay() || 7
  date.setUTCDate(date.getUTCDate() + 4 - weekday) // the Thursday of this week
  const weekYear = date.getUTCFullYear()
  const week = Math.ceil(((date.getTime() - Date.UTC(weekYear, 0, 1)) / 86_400_000 + 1) / 7)
  return { weekYear, week }
}

/**
 * The submissions.period_key for an activity completed at `now`:
 * - daily:  'YYYY-MM-DD' (campus date)
 * - weekly: 'YYYY-Www'   (campus ISO week, e.g. '2026-W44')
 * - once:   'once'
 *
 * This is the only place a period key may be built — the unique index on
 * (user_id, activity_id, period_key) is what limits completions, so every
 * write and every lookup must agree on the format.
 */
export function periodKeyFor(recurrence: Recurrence, now: Date = new Date()): string {
  if (recurrence === 'once') {
    return 'once'
  }

  const { year, month, day } = campusDate(now)

  if (recurrence === 'daily') {
    return `${year}-${pad(month)}-${pad(day)}`
  }

  const { weekYear, week } = isoWeek(year, month, day)
  return `${weekYear}-W${pad(week)}`
}

const campusClockFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: CAMPUS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

/** How far campus wall-clock time is ahead of UTC at `instant`, in ms (e.g. -5h in CDT). */
function campusOffset(instant: number) {
  const p = Object.fromEntries(
    campusClockFormat.formatToParts(new Date(instant)).map((part) => [part.type, Number(part.value)])
  )
  const wallClock = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!)
  return wallClock - Math.floor(instant / 1000) * 1000
}

/** The instant campus clocks read 12:00am on this calendar date. */
function campusMidnight(year: number, month: number, day: number) {
  const wallClock = Date.UTC(year, month - 1, day)
  // Guess with the offset at that wall-clock time read as UTC, then correct
  // once in case a daylight-saving change sits between the two. Chicago
  // changes at 2am, so midnight itself always exists and is unambiguous.
  const guess = wallClock - campusOffset(wallClock)
  return new Date(wallClock - campusOffset(guess))
}

/**
 * When the period containing `now` ends and the activity can be completed
 * again: the next campus midnight (daily) or the next campus Monday 12:00am
 * (weekly). Null for one-time activities, which never reset.
 */
export function nextPeriodStart(recurrence: Recurrence, now: Date = new Date()): Date | null {
  if (recurrence === 'once') {
    return null
  }

  const { year, month, day } = campusDate(now)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay() || 7 // Mon=1 … Sun=7
  const daysAhead = recurrence === 'daily' ? 1 : 8 - weekday
  // Date.UTC normalises day overflow (e.g. Oct 32 → Nov 1).
  const next = new Date(Date.UTC(year, month - 1, day + daysAhead))
  return campusMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate())
}
