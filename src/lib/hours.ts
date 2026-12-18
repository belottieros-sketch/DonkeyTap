/**
 * Stato aperto/chiuso dagli orari settimanali, nel fuso orario
 * dell'organizzazione (mai quello del server o del visitatore).
 *
 * Formato: {"mon": [["12:00","15:30"], ["19:00","01:00"]], ...}. Un intervallo
 * che chiude "prima" di aprire prosegue oltre la mezzanotte nel giorno dopo.
 */

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type OpeningHours = Partial<Record<Weekday, [string, string][]>>;

export type OpeningState =
  | { open: true; closesAt: string }
  | { open: false; opensAt: { time: string; dayOffset: number; weekday: Weekday } | null };

const DAY_MINUTES = 24 * 60;
const WEEK_MINUTES = 7 * DAY_MINUTES;
const TIME = /^([01]\d|2[0-4]):([0-5]\d)$/;

function toMinutes(value: string): number | null {
  const match = TIME.exec(value);
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  return minutes <= DAY_MINUTES ? minutes : null;
}

function formatTime(minutes: number): string {
  const m = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Giorno della settimana e minuti dalla mezzanotte nel fuso indicato. */
export function localWeekMinute(now: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const day = WEEKDAYS.indexOf(get("weekday").toLowerCase().slice(0, 3) as Weekday);
  const minutes = Number(get("hour")) * 60 + Number(get("minute"));
  return Math.max(0, day) * DAY_MINUTES + minutes;
}

/** Intervalli in minuti dall'inizio della settimana (lunedì 00:00), uniti se contigui. */
function weeklyIntervals(hours: OpeningHours): [number, number][] {
  const intervals: [number, number][] = [];
  WEEKDAYS.forEach((day, index) => {
    for (const range of hours[day] ?? []) {
      const start = toMinutes(range[0]);
      const endRaw = toMinutes(range[1]);
      if (start === null || endRaw === null || start === DAY_MINUTES) continue;
      const end = endRaw <= start ? endRaw + DAY_MINUTES : endRaw;
      const base = index * DAY_MINUTES;
      intervals.push([base + start, base + end]);
    }
  });
  intervals.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const current of intervals) {
    const last = merged.at(-1);
    if (last && current[0] <= last[1]) last[1] = Math.max(last[1], current[1]);
    else merged.push([...current]);
  }
  return merged;
}

export function openingState(
  hours: OpeningHours | null | undefined,
  timeZone: string,
  now: Date = new Date(),
): OpeningState | null {
  if (!hours) return null;
  const intervals = weeklyIntervals(hours);
  if (intervals.length === 0) return null;

  const current = localWeekMinute(now, timeZone);

  // Aperto se un intervallo contiene l'istante (anche quello di domenica notte
  // che prosegue nel lunedì successivo).
  for (const [start, end] of intervals) {
    for (const t of [current, current + WEEK_MINUTES]) {
      if (t >= start && t < end) {
        // Se un intervallo della settimana seguente parte esattamente alla
        // chiusura, l'orario di chiusura è quello successivo.
        const next = intervals.find(([s]) => s + WEEK_MINUTES === end);
        return { open: true, closesAt: formatTime(next ? next[1] : end) };
      }
    }
  }

  const starts = intervals.map(([s]) => s);
  const nextStart = starts.find((s) => s > current) ?? (starts[0] ?? 0) + WEEK_MINUTES;
  const dayOffset = Math.floor(nextStart / DAY_MINUTES) - Math.floor(current / DAY_MINUTES);
  const weekday = WEEKDAYS[Math.floor(nextStart / DAY_MINUTES) % 7] ?? "mon";
  return { open: false, opensAt: { time: formatTime(nextStart), dayOffset, weekday } };
}
