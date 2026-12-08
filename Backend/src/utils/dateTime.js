const parseOffsetMinutes = (offset) => {
  if (offset !== undefined && offset !== null && offset !== '') {
    const num = Number(offset);
    if (Number.isFinite(num) && num >= -720 && num <= 840) {
      return Math.trunc(num);
    }
  }
  const envDefault = Number(process.env.APP_DEFAULT_TIMEZONE_OFFSET_MINUTES);
  if (Number.isFinite(envDefault) && envDefault >= -720 && envDefault <= 840) {
    return Math.trunc(envDefault);
  }
  // Default to IST (UTC+05:30 => getTimezoneOffset() = -330) rather than host OS TZ
  return -330;
};

/**
 * Parse a YYYY-MM-DD date string and 12h/24h time string deterministically
 * into a UTC Date without depending on the server OS local timezone.
 */
const computeDepartureAt = ({
  departureAt,
  departureDate,
  departureTime,
  timezoneOffsetMinutes
} = {}) => {
  if (departureAt) {
    const explicit = departureAt instanceof Date ? departureAt : new Date(departureAt);
    if (!Number.isNaN(explicit.getTime())) {
      return explicit;
    }
  }

  if (!departureDate || !departureTime) return null;
  const dateMatch = String(departureDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const timeMatch = String(departureTime)
    .trim()
    .toUpperCase()
    .match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/);

  if (!dateMatch || !timeMatch) return null;

  const year = parseInt(dateMatch[1], 10);
  const month = parseInt(dateMatch[2], 10);
  const day = parseInt(dateMatch[3], 10);
  let hours = parseInt(timeMatch[1], 10);
  const minutes = parseInt(timeMatch[2], 10);
  const meridian = timeMatch[3];

  if (meridian === 'PM' && hours < 12) hours += 12;
  if (meridian === 'AM' && hours === 12) hours = 0;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59) {
    return null;
  }

  const offsetMins = parseOffsetMinutes(timezoneOffsetMinutes);
  // getTimezoneOffset() = UTC_minutes - local_minutes => UTC_ms = local_as_UTC_ms + offsetMins * 60_000
  const utcMs = Date.UTC(year, month - 1, day, hours, minutes, 0, 0) + offsetMins * 60_000;
  const parsed = new Date(utcMs);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatDateKeyInOffset = (date = new Date(), timezoneOffsetMinutes) => {
  const offsetMins = parseOffsetMinutes(timezoneOffsetMinutes);
  const shifted = new Date(date.getTime() - offsetMins * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

module.exports = {
  parseOffsetMinutes,
  computeDepartureAt,
  formatDateKeyInOffset
};
