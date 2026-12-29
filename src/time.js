// Wall-clock time in an IANA zone -> UTC milliseconds.
const partsOf = (ms, tz) => {
  const p = {};
  for (const x of new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(ms)) p[x.type] = +x.value;
  return p;
};
const offset = (ms, tz) => {
  const p = partsOf(ms, tz);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
};
export const isZone = (tz) => {
  if (typeof tz !== 'string' || !/^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$/.test(tz)) return false;
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
};
export function localToUtc(local, tz) {
  const wall = Date.parse(local + ':00Z');
  let t = wall - offset(wall, tz);
  t = wall - offset(t, tz); // settle across a DST edge
  return t;
}
export function nextMidnight(now, tz) {
  const p = partsOf(now, tz);
  const next = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  return localToUtc(next.toISOString().slice(0, 16), tz);
}
