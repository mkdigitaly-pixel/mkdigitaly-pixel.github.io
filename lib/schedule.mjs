const offset = '+05:00';
const previousReleaseTimes = ['12:00', '15:00', '18:00'];
const threeDailyReleaseTimes = ['15:00', '18:00', '21:00'];
export const releaseTimes = ['12:00', '15:00', '18:00', '21:00'];
const newScheduleStartsOn = '2026-11-11';
export const fourDailyStartsOn = '2026-12-11';
// 22:00 Moscow is midnight of the following Yekaterinburg calendar day.
export const fiveDailyStartsOn = '2026-12-24';
export const experimentalReleaseTimes = ['00:00'];
// Approved seven-day format test. These are editorial dates in Moscow;
// 13:00 Moscow is 15:00 on the same calendar date in Yekaterinburg.
export const digitSearchTrial = Object.freeze({ startDate: '2027-01-05', endDate: '2027-01-11', releaseTime: '15:00' });
export function isDigitSearchTrialDay(day) { return day >= digitSearchTrial.startDate && day <= digitSearchTrial.endDate; }
// Owner-approved supplemental series: 07:00 Moscow / 09:00 Yekaterinburg.
export const stereogramSeries = Object.freeze({ startDate: '2027-01-01', everyDays: 3, releaseTime: '09:00' });
export function isStereogramDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return false;
  const elapsed = (date.getTime() - Date.parse(stereogramSeries.startDate + 'T00:00:00Z')) / 86400000;
  return elapsed >= 0 && elapsed % stereogramSeries.everyDays === 0;
}
export function dailyReleaseLimit(day) {
  return (day >= fiveDailyStartsOn ? 5 : day >= fourDailyStartsOn ? 4 : 3) + (isStereogramDay(day) ? 1 : 0);
}
export function allowedReleaseTimes(day) {
  const times = day < newScheduleStartsOn ? previousReleaseTimes : day < fourDailyStartsOn ? threeDailyReleaseTimes
    : day < fiveDailyStartsOn ? releaseTimes : [...experimentalReleaseTimes, ...releaseTimes];
  return isStereogramDay(day) ? [...times, stereogramSeries.releaseTime].sort() : times;
}
function dayAtYekaterinburg(value) { return new Date(new Date(value).getTime() + 5 * 3600000).toISOString().slice(0, 10); }
export function allocateReleaseSlots(articles, { now = new Date(), count = 3, startDate = '2026-10-23', releaseKind = 'regular' } = {}) {
  const timestamp = new Date(now).getTime();
  if (!Number.isFinite(timestamp) || !Number.isInteger(count) || count < 1 || count > 30) throw new TypeError('Invalid scheduling request');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new TypeError('Invalid start date');
  if (!['regular', 'hidden-room', 'all', 'visual-search', 'differences', 'experimental', 'digit-search-trial', 'stereogram'].includes(releaseKind)) throw new TypeError('Invalid release kind');
  const firstDay = [dayAtYekaterinburg(now), startDate].sort().at(-1);
  const day = new Date(firstDay + 'T00:00:00Z');
  const byDay = new Map();
  const reservedTimestamps = [];
  for (const article of articles) {
    const date = new Date(article.publishedAt);
    if (!Number.isFinite(date.getTime())) throw new TypeError('Invalid article date');
    const key = dayAtYekaterinburg(date);
    const values = byDay.get(key) ?? [];
    values.push(date.getTime()); byDay.set(key, values);
    reservedTimestamps.push(date.getTime());
  }
  const result = [];
  for (let days = 0; days < 366 && result.length < count; days++, day.setUTCDate(day.getUTCDate() + 1)) {
    const key = day.toISOString().slice(0, 10);
    const occupied = [...(byDay.get(key) ?? [])];
    const activeTimes = key < newScheduleStartsOn ? previousReleaseTimes : key < fourDailyStartsOn ? threeDailyReleaseTimes : releaseTimes;
    const times = releaseKind === 'stereogram' ? (isStereogramDay(key) ? [stereogramSeries.releaseTime] : [])
      : releaseKind === 'experimental' ? (key >= fiveDailyStartsOn ? experimentalReleaseTimes : [])
      : releaseKind === 'digit-search-trial' ? (isDigitSearchTrialDay(key) ? [digitSearchTrial.releaseTime] : [])
      : releaseKind === 'visual-search' ? (key >= '2026-12-18' ? ['12:00', '18:00'] : [])
      : releaseKind === 'differences' ? (key >= '2026-12-18' ? (isDigitSearchTrialDay(key) ? ['21:00'] : ['15:00', '21:00']) : [])
      : releaseKind === 'all' ? activeTimes : releaseKind === 'hidden-room' ? (key >= fourDailyStartsOn ? ['12:00'] : []) : key >= fourDailyStartsOn ? threeDailyReleaseTimes : activeTimes;
    const dailyLimit = dailyReleaseLimit(key);
    for (const time of times) {
      if (result.length === count || occupied.length >= dailyLimit) break;
      const value = key + 'T' + time + ':00' + offset;
      const candidate = new Date(value).getTime();
      if (candidate < timestamp + 3600000 || reservedTimestamps.some(t => Math.abs(t - candidate) < 3 * 3600000)) continue;
      result.push(value); occupied.push(candidate); reservedTimestamps.push(candidate);
    }
  }
  if (result.length !== count) throw new Error('No free release slots');
  return result;
}
