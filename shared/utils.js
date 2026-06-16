// shared/utils.js — loaded via <script> tag and importScripts(); exposes globals

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

function getLocalDateString(timezone) {
  // Returns YYYY-MM-DD in the given timezone using en-CA locale trick
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date());
}

function getISOWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return { year: d.getUTCFullYear(), week };
}

function getWeekDates(year, isoWeek) {
  // Returns array of 7 YYYY-MM-DD strings (Mon–Sun) for the given ISO week
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const jan4Day = jan4.getUTCDay() || 7;
  const weekStart = new Date(jan4);
  weekStart.setUTCDate(jan4.getUTCDate() - jan4Day + 1 + (isoWeek - 1) * 7);
  const dates = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setUTCDate(weekStart.getUTCDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getPreviousNDates(n, timezone) {
  const dates = [];
  const today = getLocalDateString(timezone);
  for (let i = 0; i < n; i++) {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }
  return dates;
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTime(isoString) {
  if (!isoString) return 'Never';
  const d = new Date(isoString);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function debounce(fn, ms) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), ms);
  };
}

function getMonthDates(year, month) {
  // Returns array of YYYY-MM-DD for every day in the month (month is 1-indexed)
  const days = getDaysInMonth(year, month);
  const dates = [];
  for (let d = 1; d <= days; d++) {
    const mm = String(month).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    dates.push(`${year}-${mm}-${dd}`);
  }
  return dates;
}

function scoreToHeatClass(score) {
  if (score === null || score === undefined) return 'heat-0';
  if (score >= 80) return 'heat-5';
  if (score >= 60) return 'heat-4';
  if (score >= 40) return 'heat-3';
  if (score >= 20) return 'heat-2';
  if (score > 0) return 'heat-1';
  return 'heat-0';
}
