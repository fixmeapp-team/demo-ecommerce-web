/** A day as date fields and the address write it: `2026-12-24`. */
export type DayText = string;

function readDay(dayText: DayText): Date | undefined {
  const dayParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayText);
  if (dayParts === null) return undefined;
  const [yearNumber, monthNumber, dayNumber] = dayParts.slice(1).map(Number) as [number, number, number];
  const localDay = new Date(yearNumber, monthNumber - 1, dayNumber);
  // 31 February would become a day in March.
  return localDay.getDate() === dayNumber && localDay.getMonth() === monthNumber - 1 ? localDay : undefined;
}

export function isRealDay(dayText: DayText): boolean {
  return readDay(dayText) !== undefined;
}

const writeTimestamp = (exactTime: Date) => `${exactTime.toISOString().slice(0, 19)}Z`;

/** The first second of the day in the browser's time zone, in UTC. */
export function getDayStart(dayText: DayText): string | undefined {
  const localDay = readDay(dayText);
  return localDay && writeTimestamp(localDay);
}

/** The last second of the day, so that the whole day is included. */
export function getDayEnd(dayText: DayText): string | undefined {
  const localDay = readDay(dayText);
  if (localDay === undefined) return undefined;
  localDay.setDate(localDay.getDate() + 1);
  localDay.setSeconds(localDay.getSeconds() - 1);
  return writeTimestamp(localDay);
}

/** Both days are included, in the admin's time zone. Empty when not chosen. */
export type DayRange = { firstDay: DayText; lastDay: DayText };

export function isWrongRange({ firstDay, lastDay }: DayRange): boolean {
  return firstDay !== "" && lastDay !== "" && lastDay < firstDay;
}

/** From the address: `from=2026-12-01&to=2026-12-24`. Wrong values count as not chosen. */
export function readDayRange(searchParams: URLSearchParams): DayRange {
  const [firstDay = "", lastDay = ""] = ["from", "to"].map((dayName) => {
    const dayText = searchParams.get(dayName) ?? "";
    return isRealDay(dayText) ? dayText : "";
  });
  return { firstDay, lastDay: isWrongRange({ firstDay, lastDay }) ? "" : lastDay };
}

export function writeDayRange({ firstDay, lastDay }: DayRange, searchParams: URLSearchParams): void {
  if (firstDay !== "") searchParams.set("from", firstDay);
  if (lastDay !== "") searchParams.set("to", lastDay);
}

/** The filter of the API, which wants the times in UTC. */
export function makeDayQuery({ firstDay, lastDay }: DayRange) {
  const startTime = getDayStart(firstDay);
  const endTime = getDayEnd(lastDay);
  return {
    ...(startTime === undefined ? {} : { "filter[created_at][gte]": startTime }),
    ...(endTime === undefined ? {} : { "filter[created_at][lte]": endTime }),
  };
}
