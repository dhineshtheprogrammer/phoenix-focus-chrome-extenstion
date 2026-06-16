// dashboard/dashboard.js

let weeklyChart = null;
let monthlyChart = null;
let currentWeekYear = null;
let currentWeekNum = null;
let currentMonthYear = null;
let currentMonthNum = null;
let _settings = {};

// ── Init ───────────────────────────────────────────────────────────────────

async function init() {
  await initDB();
  _settings = await getSettings();

  const today = getLocalDateString(_settings.timezone);
  const { year, week } = getISOWeek(new Date(today + 'T00:00:00'));
  currentWeekYear = year;
  currentWeekNum = week;

  const [yr, mo] = today.split('-').map(Number);
  currentMonthYear = yr;
  currentMonthNum = mo;

  setupTabs();
  await renderDailyPanel();

  // Listen for CHECK_AND_SYNC from service worker
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.type === 'CHECK_AND_SYNC') {
      attemptAutoSync().then(() => sendResponse({ ok: true }));
      return true;
    }
  });
}

async function attemptAutoSync() {
  try {
    const handle = await getFileHandle();
    if (!handle) return;
    const ok = await verifyFilePermission(handle);
    if (ok) {
      await saveToFile();
      await storageSet({ pendingSyncRequired: false });
    }
  } catch (e) {}
}

// ── Tabs ───────────────────────────────────────────────────────────────────

const TABS = ['daily', 'weekly', 'monthly', 'habits'];

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach(p => {
        p.classList.toggle('hidden', p.id !== `panel-${tab}`);
      });
      if (tab === 'weekly') await renderWeeklyPanel();
      if (tab === 'monthly') await renderMonthlyPanel();
      if (tab === 'habits') await renderHabitsPanel();
      if (tab === 'heatmap') await renderHeatmapPanel();
    });
  });
}

// ── Daily Panel ────────────────────────────────────────────────────────────

async function renderDailyPanel() {
  const today = getLocalDateString(_settings.timezone);
  const habits = await getHabits();
  const log = await getDailyLog(today);
  const streaks = await getStreaks();

  const score = calculateDailyScore(habits, log);
  const target = _settings.dailyTarget || 70;

  // Score card
  const scoreEl = document.getElementById('daily-score-val');
  scoreEl.textContent = score !== null ? Math.round(score) : '--';
  scoreEl.style.color = score !== null ? getScoreColor(score) : '';

  document.getElementById('daily-score-sub').textContent =
    score !== null ? `out of 100` : 'No habits tracked yet';

  // Target card
  document.getElementById('daily-target-val').textContent = target;
  if (score !== null) {
    const diff = score - target;
    document.getElementById('daily-target-sub').textContent =
      diff >= 0 ? `✓ +${Math.round(diff)} above target` : `${Math.round(Math.abs(diff))} to go`;
  }

  // Completed habits
  const trackedCount = habits.filter(h => {
    const e = log[h.id];
    return e && (e.score || 0) > 0;
  }).length;
  document.getElementById('daily-completed-val').textContent = `${trackedCount}/${habits.length}`;
  document.getElementById('daily-completed-sub').textContent = habits.length > 0
    ? `${Math.round((trackedCount / habits.length) * 100)}% done`
    : '';

  // Achievements
  const achInfo = await getScoreStreakInfo(_settings.timezone);
  const achEl = document.getElementById('daily-achievements');
  if (achInfo.current > 0 || achInfo.earned.length > 0) {
    achEl.style.display = 'block';
    renderAchievements(achInfo, 'daily-achievements');
  } else {
    achEl.style.display = 'none';
  }

  // Contribution list
  const contribList = document.getElementById('contribution-list');
  contribList.innerHTML = '';

  if (habits.length === 0) {
    contribList.innerHTML = '<div class="empty-msg">No habits configured. <a href="#" id="link-settings">Open Settings</a> to add habits.</div>';
    document.getElementById('link-settings')?.addEventListener('click', e => {
      e.preventDefault();
      chrome.tabs.create({ url: chrome.runtime.getURL('settings/settings.html') });
    });
    return;
  }

  const totalPosWeight = habits.filter(h => !h.isNegative).reduce((s, h) => s + h.weight, 0);

  habits.forEach(habit => {
    const entry = log[habit.id];
    const score = entry ? (entry.score || 0) : 0;
    const maxPossible = habit.maxScore;
    const pct = maxPossible > 0 ? Math.round((score / maxPossible) * 100) : 0;
    const streak = (streaks[habit.id] || {}).current || 0;

    const row = document.createElement('div');
    row.className = `contrib-row${habit.isNegative ? ' contrib-negative' : ''}`;
    row.innerHTML = `
      <div class="contrib-header">
        <span class="contrib-name">${escapeHtml(habit.name)}</span>
        <div class="contrib-meta">
          ${streak > 0 ? `<span class="streak-badge">🔥 ${streak}</span>` : ''}
          <span class="contrib-score">${score} / ${maxPossible}</span>
        </div>
      </div>
      <div class="contrib-bar-wrap">
        <div class="contrib-bar ${habit.isNegative ? 'bar-negative' : 'bar-positive'}"
             style="width: ${pct}%"></div>
      </div>
    `;
    contribList.appendChild(row);
  });
}

// ── Weekly Panel ───────────────────────────────────────────────────────────

async function renderWeeklyPanel() {
  const stats = await getWeeklyStats(currentWeekYear, currentWeekNum);
  const settings = await getSettings();
  const weeklyTarget = settings.weeklyTarget || 490;

  // Update label
  const dates = stats.dates;
  const startLabel = formatDisplayDate(dates[0]);
  const endLabel = formatDisplayDate(dates[6]);
  document.getElementById('week-label').textContent = `${startLabel} — ${endLabel}`;

  // Stats
  document.getElementById('weekly-avg').textContent =
    stats.avgScore !== null ? Math.round(stats.avgScore) : '--';

  const weekTotal = stats.totalScore;
  document.getElementById('weekly-target-val').textContent = weeklyTarget;
  document.getElementById('weekly-target-sub').textContent = weekTotal > 0
    ? `${Math.round(weekTotal)} total scored`
    : 'No data yet';

  const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  if (stats.bestDayIndex !== null) {
    document.getElementById('weekly-best').textContent =
      `${DAY_NAMES[stats.bestDayIndex]} (${Math.round(stats.dailyScores[stats.bestDayIndex])})`;
  } else {
    document.getElementById('weekly-best').textContent = '--';
  }

  // Chart
  const isDark = document.documentElement.classList.contains('dark');
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
  const tickColor = isDark ? '#6b7280' : '#9ca3af';

  const ctx = document.getElementById('weekly-chart').getContext('2d');
  if (weeklyChart) weeklyChart.destroy();

  weeklyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: DAY_NAMES,
      datasets: [{
        label: 'Daily Score',
        data: stats.dailyScores,
        backgroundColor: stats.dailyScores.map(s => {
          if (s === null) return isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
          if (s >= 80) return 'rgba(34,197,94,0.75)';
          if (s >= 60) return 'rgba(132,204,22,0.75)';
          if (s >= 40) return 'rgba(245,158,11,0.75)';
          return 'rgba(239,68,68,0.75)';
        }),
        borderRadius: 4,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ctx => ctx.raw !== null ? `Score: ${Math.round(ctx.raw)}` : 'No data'
          }
        }
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid: { color: gridColor },
          ticks: { color: tickColor, stepSize: 20 },
          border: { display: false }
        },
        x: {
          grid: { display: false },
          ticks: { color: tickColor }
        }
      }
    }
  });

  // Week navigation
  document.getElementById('btn-prev-week').onclick = async () => {
    currentWeekNum--;
    if (currentWeekNum < 1) {
      currentWeekYear--;
      currentWeekNum = getISOWeeksInYear(currentWeekYear);
    }
    await renderWeeklyPanel();
  };

  document.getElementById('btn-next-week').onclick = async () => {
    const today = getLocalDateString(settings.timezone);
    const { year: ty, week: tw } = getISOWeek(new Date(today + 'T00:00:00'));
    if (currentWeekYear === ty && currentWeekNum >= tw) return;
    currentWeekNum++;
    if (currentWeekNum > getISOWeeksInYear(currentWeekYear)) {
      currentWeekNum = 1;
      currentWeekYear++;
    }
    await renderWeeklyPanel();
  };
}

function getISOWeeksInYear(year) {
  const dec28 = new Date(year, 11, 28);
  return getISOWeek(dec28).week;
}

// ── Monthly Panel ──────────────────────────────────────────────────────────

async function renderMonthlyPanel() {
  const stats = await getMonthlyStats(currentMonthYear, currentMonthNum);

  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  document.getElementById('month-label').textContent =
    `${MONTH_NAMES[currentMonthNum - 1]} ${currentMonthYear}`;

  document.getElementById('monthly-avg').textContent =
    stats.avg !== null ? Math.round(stats.avg) : '--';
  document.getElementById('monthly-days').textContent =
    `${stats.daysTracked} / ${stats.totalDays}`;

  const validDays = stats.calendarData.filter(d => d.score !== null);
  if (validDays.length > 0) {
    const best = validDays.reduce((a, b) => b.score > a.score ? b : a);
    document.getElementById('monthly-best').textContent =
      `${best.date.slice(-2)} (${Math.round(best.score)})`;
  } else {
    document.getElementById('monthly-best').textContent = '--';
  }

  renderCalendar(stats.calendarData, currentMonthYear, currentMonthNum);
  renderMonthlyTrend(stats.trendData);

  document.getElementById('btn-prev-month').onclick = async () => {
    currentMonthNum--;
    if (currentMonthNum < 1) { currentMonthNum = 12; currentMonthYear--; }
    await renderMonthlyPanel();
  };

  document.getElementById('btn-next-month').onclick = async () => {
    const today = getLocalDateString(_settings.timezone);
    const [ty, tm] = today.split('-').map(Number);
    if (currentMonthYear === ty && currentMonthNum >= tm) return;
    currentMonthNum++;
    if (currentMonthNum > 12) { currentMonthNum = 1; currentMonthYear++; }
    await renderMonthlyPanel();
  };
}

function renderCalendar(calendarData, year, month) {
  const grid = document.getElementById('calendar-grid');
  grid.innerHTML = '';

  const DAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  DAY_HEADERS.forEach(d => {
    const h = document.createElement('div');
    h.className = 'cal-header';
    h.textContent = d;
    grid.appendChild(h);
  });

  // Compute first day offset (Monday = 0)
  const firstDay = new Date(year, month - 1, 1).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  for (let i = 0; i < offset; i++) {
    const empty = document.createElement('div');
    empty.className = 'cal-cell empty';
    grid.appendChild(empty);
  }

  calendarData.forEach(({ date, score }) => {
    const cell = document.createElement('div');
    cell.className = `cal-cell ${scoreToHeatClass(score)}`;
    cell.textContent = parseInt(date.slice(-2));
    if (score !== null) {
      cell.title = `${formatDisplayDate(date)}: ${Math.round(score)}`;
    } else {
      cell.title = formatDisplayDate(date);
    }
    grid.appendChild(cell);
  });
}

function renderMonthlyTrend(trendData) {
  const isDark = document.documentElement.classList.contains('dark');
  const gridColor = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
  const tickColor = isDark ? '#6b7280' : '#9ca3af';
  const accentColor = isDark ? '#818cf8' : '#6366f1';

  const ctx = document.getElementById('monthly-chart').getContext('2d');
  if (monthlyChart) monthlyChart.destroy();

  const validTrend = trendData.filter(d => d.score !== null);
  if (validTrend.length === 0) {
    monthlyChart = null;
    return;
  }

  monthlyChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: trendData.map(d => d.day),
      datasets: [{
        data: trendData.map(d => d.score),
        borderColor: accentColor,
        backgroundColor: isDark ? 'rgba(129,140,248,0.1)' : 'rgba(99,102,241,0.08)',
        tension: 0.3,
        pointRadius: 3,
        pointBackgroundColor: accentColor,
        fill: true,
        spanGaps: true
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          min: 0,
          max: 100,
          grid: { color: gridColor },
          ticks: { color: tickColor, stepSize: 20 },
          border: { display: false }
        },
        x: {
          grid: { display: false },
          ticks: { color: tickColor }
        }
      }
    }
  });
}

// ── Habits Panel ───────────────────────────────────────────────────────────

async function renderHabitsPanel() {
  const habits = await getHabits();
  const streaks = await getStreaks();
  const settings = await getSettings();
  const tbody = document.getElementById('habits-table-body');
  tbody.innerHTML = '';

  if (habits.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-msg">No habits yet. Add them in Settings.</td></tr>';
    return;
  }

  const correlations = await getHabitCorrelations(30, settings.timezone);
  const corrMap = {};
  correlations.forEach(c => { corrMap[c.habitId] = c.correlation; });

  for (const habit of habits) {
    const streak = streaks[habit.id] || { current: 0, longest: 0 };
    const stats = await getHabitStats(habit.id, 30, settings.timezone);
    const corr = corrMap[habit.id];

    const typeLabel = { binary: 'Binary', multilevel: 'Multi-Level', numeric: 'Numeric' }[habit.type] || habit.type;

    let corrHtml = '<span class="corr-na">—</span>';
    if (corr !== null && corr !== undefined) {
      const pct = Math.round(Math.abs(corr) * 100);
      const cls = corr >= 0.3 ? 'corr-strong' : corr >= 0.1 ? 'corr-moderate' : corr <= -0.1 ? 'corr-negative' : 'corr-weak';
      const sign = corr >= 0 ? '+' : '';
      corrHtml = `<span class="corr-val ${cls}" title="${pct}% correlation with total score">${sign}${corr.toFixed(2)}</span>`;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <div class="habit-cell-name">${escapeHtml(habit.name)}</div>
        <div class="habit-cell-meta">${habit.isNegative ? '⬇ Negative' : '⬆ Positive'} · W:${habit.weight}</div>
      </td>
      <td><span class="type-tag">${typeLabel}</span></td>
      <td>
        <div class="streak-info">
          ${streak.current > 0 ? `<span class="streak-fire">🔥 ${streak.current}</span>` : '<span class="streak-zero">—</span>'}
          ${streak.longest > 0 ? `<div class="streak-best">Best: ${streak.longest}</div>` : ''}
        </div>
      </td>
      <td>
        <div class="progress-cell">
          <div class="progress-bar-wrap">
            <div class="progress-bar" style="width: ${stats.completionRate}%"></div>
          </div>
          <span class="progress-pct">${stats.completionRate}%</span>
        </div>
      </td>
      <td class="avg-score-cell">${stats.avgScore > 0 ? stats.avgScore : '—'}</td>
      <td class="corr-cell">${corrHtml}</td>
    `;
    tbody.appendChild(tr);
  }
}

// ── Heatmap Panel ──────────────────────────────────────────────────────────

async function renderHeatmapPanel() {
  const yrStats = await getYearlyStats(_settings.timezone);
  const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  document.getElementById('yearly-days-val').textContent = yrStats.daysTracked;
  document.getElementById('yearly-avg-val').textContent =
    yrStats.yearlyAvg !== null ? yrStats.yearlyAvg : '--';

  if (yrStats.bestMonth) {
    const [, m] = yrStats.bestMonth.ym.split('-').map(Number);
    document.getElementById('yearly-best-val').textContent =
      `${MONTH_NAMES[m - 1]} ${yrStats.bestMonth.ym.slice(0, 4)}`;
    document.getElementById('yearly-best-sub').textContent = `avg ${yrStats.bestMonth.avg}`;
  } else {
    document.getElementById('yearly-best-val').textContent = '--';
  }

  const achInfo = await getScoreStreakInfo(_settings.timezone);
  renderAchievements(achInfo, 'heatmap-achievements');

  const days = await getYearlyHeatmapData(_settings.timezone);
  renderYearHeatmap(days);
}

function renderAchievements(achInfo, containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const { current, longest, earned } = achInfo;

  let html = `<div class="ach-streak">Score streak: <strong>${current} day${current !== 1 ? 's' : ''}</strong>`;
  if (longest > current) html += ` &nbsp;·&nbsp; Best: ${longest} days`;
  html += `</div>`;

  if (earned.length > 0) {
    html += '<div class="ach-badges">';
    earned.forEach(a => {
      html += `<div class="ach-badge ${a.active ? 'ach-active' : 'ach-earned'}" title="${a.name}: ${a.label}">
        <span class="ach-icon">${a.icon}</span>
        <span class="ach-name">${a.name}</span>
        ${a.active ? '<span class="ach-live">active</span>' : ''}
      </div>`;
    });
    html += '</div>';
  } else {
    html += `<div class="ach-hint">Reach your daily target for 7 consecutive days to unlock 🌈 Rainbow</div>`;
  }

  el.innerHTML = html;
}

function renderYearHeatmap(days) {
  const container = document.getElementById('year-heatmap');
  container.innerHTML = '';

  const MONTH_NAMES_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  // Compute Monday-based offset for the first day
  const firstDate = new Date(days[0].date + 'T00:00:00');
  const dow = firstDate.getDay(); // 0=Sun
  const offset = dow === 0 ? 6 : dow - 1; // Monday=0...Sunday=6

  // Pad beginning with nulls, then chunk into 7-day weeks
  const padded = [...Array(offset).fill(null), ...days];
  const weeks = [];
  for (let i = 0; i < padded.length; i += 7) {
    weeks.push(padded.slice(i, Math.min(i + 7, padded.length)));
  }

  // Determine which week columns start a new month (for labels)
  const monthLabelForWeek = weeks.map((week, wi) => {
    const firstReal = week.find(d => d !== null);
    if (!firstReal) return '';
    const m = parseInt(firstReal.date.slice(5, 7));
    if (wi === 0) return MONTH_NAMES_SHORT[m - 1];
    const prevWeek = weeks[wi - 1];
    const prevReal = prevWeek.find(d => d !== null);
    if (!prevReal) return MONTH_NAMES_SHORT[m - 1];
    const pm = parseInt(prevReal.date.slice(5, 7));
    return m !== pm ? MONTH_NAMES_SHORT[m - 1] : '';
  });

  const wrapper = document.createElement('div');
  wrapper.className = 'heatmap-wrapper';

  // Day-of-week labels (left column)
  const dayLabels = document.createElement('div');
  dayLabels.className = 'heatmap-day-labels';
  ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].forEach(label => {
    const span = document.createElement('span');
    span.textContent = label;
    dayLabels.appendChild(span);
  });
  wrapper.appendChild(dayLabels);

  // Scrollable right section
  const scroll = document.createElement('div');
  scroll.className = 'heatmap-scroll';

  // Month label row above grid
  const monthRow = document.createElement('div');
  monthRow.className = 'heatmap-month-row';
  monthLabelForWeek.forEach(label => {
    const span = document.createElement('span');
    span.className = 'heatmap-month-label';
    span.textContent = label;
    monthRow.appendChild(span);
  });
  scroll.appendChild(monthRow);

  // The actual grid: flex row of week columns
  const grid = document.createElement('div');
  grid.className = 'heatmap-grid';

  weeks.forEach(week => {
    const col = document.createElement('div');
    col.className = 'heatmap-week';
    for (let row = 0; row < 7; row++) {
      const day = week[row];
      const cell = document.createElement('div');
      if (!day) {
        cell.className = 'heatmap-cell heatmap-empty';
      } else {
        cell.className = `heatmap-cell ${scoreToHeatClass(day.score)}`;
        cell.title = day.score !== null
          ? `${formatDisplayDate(day.date)}: ${Math.round(day.score)}`
          : formatDisplayDate(day.date);
      }
      col.appendChild(cell);
    }
    grid.appendChild(col);
  });

  scroll.appendChild(grid);
  wrapper.appendChild(scroll);
  container.appendChild(wrapper);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Start ──────────────────────────────────────────────────────────────────

init().catch(console.error);
