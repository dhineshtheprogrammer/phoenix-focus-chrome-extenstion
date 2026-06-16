// shared/analytics.js — stats computation

async function getWeeklyStats(year, isoWeek) {
  const dates = getWeekDates(year, isoWeek);
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();

  const dailyScores = dates.map(date => {
    const log = allLogs[date];
    if (!log || Object.keys(log).filter(k => k !== 'totalScore' && k !== 'completedAt').length === 0) {
      return null;
    }
    return log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log);
  });

  const validScores = dailyScores.filter(s => s !== null);
  const avgScore = validScores.length > 0
    ? Math.round((validScores.reduce((s, v) => s + v, 0) / validScores.length) * 10) / 10
    : null;

  let bestDay = null, worstDay = null;
  dailyScores.forEach((score, i) => {
    if (score === null) return;
    if (bestDay === null || score > dailyScores[bestDay]) bestDay = i;
    if (worstDay === null || score < dailyScores[worstDay]) worstDay = i;
  });

  return {
    dates,
    dailyScores,
    avgScore,
    bestDayIndex: bestDay,
    worstDayIndex: worstDay,
    totalScore: validScores.reduce((s, v) => s + v, 0),
    daysTracked: validScores.length
  };
}

async function getMonthlyStats(year, month) {
  const dates = getMonthDates(year, month);
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();

  const calendarData = dates.map(date => {
    const log = allLogs[date];
    if (!log || Object.keys(log).filter(k => k !== 'totalScore' && k !== 'completedAt').length === 0) {
      return { date, score: null };
    }
    const score = log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log);
    return { date, score };
  });

  const validEntries = calendarData.filter(d => d.score !== null);
  const avg = validEntries.length > 0
    ? Math.round((validEntries.reduce((s, d) => s + d.score, 0) / validEntries.length) * 10) / 10
    : null;

  return {
    calendarData,
    avg,
    trendData: calendarData.map(d => ({ day: parseInt(d.date.slice(-2)), score: d.score })),
    daysTracked: validEntries.length,
    totalDays: dates.length
  };
}

function getStreakForHabit(habitId, allDailyLogs, timezone) {
  const today = getLocalDateString(timezone);
  const allDates = Object.keys(allDailyLogs).sort().reverse();

  let current = 0;
  let longest = 0;
  let streak = 0;
  let expectingDate = today;
  let countingCurrent = true;

  for (const date of allDates) {
    const log = allDailyLogs[date];
    const entry = log ? log[habitId] : null;
    const done = entry && (entry.score || 0) > 0;

    if (date === expectingDate) {
      if (done) {
        streak++;
        if (countingCurrent) current++;
        longest = Math.max(longest, streak);
        const d = new Date(date + 'T00:00:00');
        d.setDate(d.getDate() - 1);
        expectingDate = d.toISOString().slice(0, 10);
      } else {
        if (countingCurrent) countingCurrent = false;
        streak = 0;
        const d = new Date(date + 'T00:00:00');
        d.setDate(d.getDate() - 1);
        expectingDate = d.toISOString().slice(0, 10);
      }
    } else if (date < expectingDate) {
      // gap in dates — reset streak
      if (countingCurrent) countingCurrent = false;
      streak = 0;
      if (done) {
        streak = 1;
        const d = new Date(date + 'T00:00:00');
        d.setDate(d.getDate() - 1);
        expectingDate = d.toISOString().slice(0, 10);
      } else {
        const d = new Date(date + 'T00:00:00');
        d.setDate(d.getDate() - 1);
        expectingDate = d.toISOString().slice(0, 10);
      }
    }
  }

  return { current, longest: Math.max(longest, current) };
}

async function updateAllStreaks(habits, timezone) {
  const allLogs = await getAllDailyLogs();
  const streaks = {};
  for (const habit of habits) {
    streaks[habit.id] = getStreakForHabit(habit.id, allLogs, timezone);
  }
  await saveStreaks(streaks);
  return streaks;
}

function getCompletionRate(habitId, allDailyLogs, days, timezone) {
  const dates = getPreviousNDates(days, timezone);
  let completed = 0;
  for (const date of dates) {
    const log = allDailyLogs[date];
    const entry = log ? log[habitId] : null;
    if (entry && (entry.score || 0) > 0) completed++;
  }
  return Math.round((completed / days) * 100);
}

async function getHabitStats(habitId, days, timezone) {
  const allLogs = await getAllDailyLogs();
  const dates = getPreviousNDates(days, timezone);
  let totalScore = 0;
  let daysTracked = 0;

  for (const date of dates) {
    const log = allLogs[date];
    const entry = log ? log[habitId] : null;
    if (entry && (entry.score || 0) > 0) {
      totalScore += entry.score;
      daysTracked++;
    }
  }

  return {
    completionRate: getCompletionRate(habitId, allLogs, days, timezone),
    avgScore: daysTracked > 0 ? Math.round((totalScore / daysTracked) * 10) / 10 : 0,
    totalDaysTracked: daysTracked
  };
}

async function getDailyScoreHistory(days, timezone) {
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();
  const dates = getPreviousNDates(days, timezone).reverse();

  return dates.map(date => {
    const log = allLogs[date];
    if (!log || Object.keys(log).filter(k => k !== 'totalScore' && k !== 'completedAt').length === 0) {
      return { date, score: null };
    }
    const score = log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log);
    return { date, score };
  });
}

// ── Yearly Heatmap ─────────────────────────────────────────────────────────

async function getYearlyHeatmapData(timezone) {
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();
  const today = getLocalDateString(timezone);
  const days = [];
  for (let i = 364; i >= 0; i--) {
    const d = new Date(today + 'T00:00:00');
    d.setDate(d.getDate() - i);
    const dateStr = Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(d);
    const log = allLogs[dateStr];
    let score = null;
    if (log && Object.keys(log).filter(k => k !== 'totalScore' && k !== 'completedAt').length > 0) {
      score = log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log);
    }
    days.push({ date: dateStr, score });
  }
  return days; // 365 items, oldest → newest
}

async function getYearlyStats(timezone) {
  const data = await getYearlyHeatmapData(timezone);
  const validDays = data.filter(d => d.score !== null);

  const monthMap = {};
  validDays.forEach(({ date, score }) => {
    const ym = date.slice(0, 7);
    if (!monthMap[ym]) monthMap[ym] = { sum: 0, count: 0 };
    monthMap[ym].sum += score;
    monthMap[ym].count++;
  });

  const months = Object.entries(monthMap).map(([ym, v]) => ({
    ym, avg: Math.round((v.sum / v.count) * 10) / 10, days: v.count
  }));

  const best = months.length > 0 ? months.reduce((a, b) => b.avg > a.avg ? b : a) : null;
  const worst = months.length > 0 ? months.reduce((a, b) => b.avg < a.avg ? b : a) : null;
  const avg = validDays.length > 0
    ? Math.round((validDays.reduce((s, d) => s + d.score, 0) / validDays.length) * 10) / 10
    : null;

  return { daysTracked: validDays.length, yearlyAvg: avg, bestMonth: best, worstMonth: worst };
}

// ── Habit Correlation Analysis ─────────────────────────────────────────────

function _pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom === 0 ? null : Math.round((num / denom) * 100) / 100;
}

async function getHabitCorrelations(days, timezone) {
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();
  const dates = getPreviousNDates(days, timezone);

  const pairs = dates.map(date => {
    const log = allLogs[date];
    if (!log || Object.keys(log).filter(k => k !== 'totalScore' && k !== 'completedAt').length === 0) return null;
    const ts = log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log);
    return { date, ts };
  }).filter(Boolean);

  if (pairs.length < 3) return habits.map(h => ({ habitId: h.id, correlation: null }));

  const ys = pairs.map(p => p.ts);
  return habits.map(habit => {
    const xs = pairs.map(({ date }) => {
      const entry = (allLogs[date] || {})[habit.id];
      return entry ? (entry.score || 0) : 0;
    });
    return { habitId: habit.id, correlation: _pearson(xs, ys) };
  });
}

// ── Score-Streak Achievements ─────────────────────────────────────────────

async function getScoreStreakInfo(timezone) {
  const allLogs = await getAllDailyLogs();
  const habits = await getHabits();
  const settings = await getSettings();
  const target = settings.dailyTarget || 70;
  const today = getLocalDateString(timezone);

  const sortedDates = Object.keys(allLogs).sort().reverse();
  let current = 0, longest = 0, temp = 0, expecting = today, counting = true;

  for (const date of sortedDates) {
    const log = allLogs[date];
    const s = log ? (log.totalScore !== undefined ? log.totalScore : calculateDailyScore(habits, log)) : null;
    const hit = s !== null && s >= target;

    if (date === expecting) {
      if (hit) { temp++; if (counting) current++; longest = Math.max(longest, temp); }
      else { counting = false; temp = 0; }
    } else if (date < expecting) {
      counting = false;
      temp = hit ? 1 : 0;
    }
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() - 1);
    expecting = Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(d);
  }
  longest = Math.max(longest, current);

  const MILESTONES = [
    { days: 7,  icon: '🌈', name: 'Rainbow', label: '7 days above target' },
    { days: 28, icon: '🌙', name: 'Moon',    label: '28 days above target' },
    { days: 90, icon: '🌳', name: 'Tree',    label: '90 days above target' }
  ];

  const earned = MILESTONES
    .filter(m => longest >= m.days)
    .map(m => ({ ...m, active: current >= m.days }));

  return { current, longest, earned };
}
