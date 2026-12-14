/**
 * Consistent date/time formatting and validation utilities using the user's local timezone.
 * All timestamps are persisted as ISO 8601 UTC strings and converted to local time for display.
 */

export function toMs(isoOrDate) {
  if (isoOrDate instanceof Date) return isoOrDate.getTime();
  const ms = Date.parse(isoOrDate);
  return Number.isFinite(ms) ? ms : NaN;
}

export function formatDateTimeLocal(isoString) {
  const ms = toMs(isoString);
  if (!Number.isFinite(ms)) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatDateLocal(isoString) {
  const ms = toMs(isoString);
  if (!Number.isFinite(ms)) return 'Invalid date';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(ms));
}

export function getLocalDateKey(isoString) {
  const ms = toMs(isoString);
  if (!Number.isFinite(ms)) return 'invalid';
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatTimeLocal(isoString) {
  const ms = toMs(isoString);
  if (!Number.isFinite(ms)) return 'Invalid time';
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatRelativeTime(isoString, nowMs = Date.now()) {
  const targetMs = toMs(isoString);
  if (!Number.isFinite(targetMs)) return '';
  const diffMs = targetMs - nowMs;
  const absMins = Math.round(Math.abs(diffMs) / 60000);
  if (absMins < 1) return diffMs >= 0 ? 'Starting now' : 'Just passed';
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const parts = [];
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    parts.push(`${days}d`);
    if (remHours > 0) parts.push(`${remHours}h`);
  } else {
    if (hours > 0) parts.push(`${hours}h`);
    if (mins > 0) parts.push(`${mins}m`);
  }
  const label = parts.join(' ');
  return diffMs >= 0 ? `in ${label}` : `${label} ago`;
}

export function getLocalDateTimeInputMin(nowMs = Date.now()) {
  const d = new Date(nowMs + 5 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function getLocalDateTimeInputDefault(hoursAhead = 24, nowMs = Date.now()) {
  const d = new Date(nowMs + hoursAhead * 3600 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
