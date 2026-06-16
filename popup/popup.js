// popup/popup.js

let _habits = [];
let _log = {};
let _settings = {};
let _today = '';

const RING_CIRCUMFERENCE = 314.16;

// ── Init ───────────────────────────────────────────────────────────────────

async function init() {
  await initDB();
  _settings = await getSettings();
  _today = getLocalDateString(_settings.timezone);

  document.getElementById('today-date').textContent = formatDisplayDate(_today);

  // Check pending sync
  const stored = await storageGet(['pendingSyncRequired']);
  if (stored.pendingSyncRequired) {
    const handle = await getFileHandle();
    if (handle) {
      const ok = await verifyFilePermission(handle);
      if (ok) {
        try {
          await saveToFile();
          await storageSet({ pendingSyncRequired: false });
          setSyncDot('ok');
        } catch (_) { setSyncDot('error'); }
      }
    }
  }

  // Check file linked status
  const handle = await getFileHandle();
  setSyncDot(handle ? 'ok' : 'none');

  _habits = await getHabits();
  _log = await getDailyLog(_today);

  const loadingEl = document.getElementById('loading-state');
  const emptyEl = document.getElementById('empty-state');

  loadingEl.style.display = 'none';

  if (_habits.length === 0) {
    emptyEl.classList.remove('hidden');
  } else {
    emptyEl.classList.add('hidden');
    renderHabits();
  }

  updateScoreDisplay();
  updateAchievements().catch(() => {});
  setupListeners();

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
      setSyncDot('ok');
    }
  } catch (e) {
    setSyncDot('error');
  }
}

// ── Score Ring ─────────────────────────────────────────────────────────────

function updateScoreDisplay() {
  const score = calculateDailyScore(_habits, _log);
  const scoreEl = document.getElementById('ring-score');
  const ringFill = document.getElementById('ring-fill');

  if (score === null) {
    scoreEl.textContent = '--';
    ringFill.style.strokeDashoffset = RING_CIRCUMFERENCE;
    ringFill.style.stroke = '#6b7280';
  } else {
    scoreEl.textContent = Math.round(score);
    const offset = RING_CIRCUMFERENCE - (score / 100) * RING_CIRCUMFERENCE;
    ringFill.style.strokeDashoffset = offset;
    ringFill.style.stroke = getScoreColor(score);
  }

  // Target indicator
  const target = _settings.dailyTarget || 70;
  const targetRow = document.getElementById('target-row');
  const targetBadge = document.getElementById('target-badge');
  if (score !== null) {
    targetRow.style.display = 'flex';
    if (score >= target) {
      targetBadge.textContent = `✓ Target ${target} reached`;
      targetBadge.className = 'target-badge target-met';
    } else {
      targetBadge.textContent = `${Math.round(target - score)} to target ${target}`;
      targetBadge.className = 'target-badge target-pending';
    }
  }
}

// ── Render Habits ──────────────────────────────────────────────────────────

function renderHabits() {
  const listEl = document.getElementById('habit-list');
  // Remove existing habit items (keep special states)
  listEl.querySelectorAll('.habit-item').forEach(el => el.remove());

  const positiveHabits = _habits.filter(h => !h.isNegative);
  const negativeHabits = _habits.filter(h => h.isNegative);

  if (positiveHabits.length > 0) {
    const frag = document.createDocumentFragment();
    positiveHabits.forEach(h => frag.appendChild(createHabitItem(h)));
    listEl.appendChild(frag);
  }

  if (negativeHabits.length > 0) {
    const divider = document.createElement('div');
    divider.className = 'section-divider';
    divider.textContent = 'Reduce';
    listEl.appendChild(divider);
    const frag = document.createDocumentFragment();
    negativeHabits.forEach(h => frag.appendChild(createHabitItem(h)));
    listEl.appendChild(frag);
  }
}

function createHabitItem(habit) {
  const entry = _log[habit.id];
  const item = document.createElement('div');
  item.className = `habit-item${habit.isNegative ? ' habit-negative' : ''}`;
  item.dataset.id = habit.id;

  let control = '';
  if (habit.type === 'binary') {
    const checked = entry && entry.score > 0;
    control = `
      <label class="toggle-switch">
        <input type="checkbox" class="habit-input" data-type="binary" ${checked ? 'checked' : ''}>
        <span class="toggle-slider"></span>
      </label>`;
  } else if (habit.type === 'multilevel') {
    const currentLevel = entry ? (entry.value || 0) : 0;
    const pills = (habit.levels || []).map((level, i) => `
      <button class="level-pill${i === currentLevel ? ' active' : ''}"
              data-level="${i}" data-type="multilevel">
        ${escapeHtml(level.label)}
      </button>`).join('');
    control = `<div class="level-pills">${pills}</div>`;
  } else if (habit.type === 'numeric') {
    const value = entry ? (entry.value || 0) : 0;
    const unit = habit.numericConfig ? habit.numericConfig.unit : '';
    const maxVal = habit.numericConfig ? habit.numericConfig.maxValue : 99;
    control = `
      <div class="numeric-stepper">
        <button class="step-btn" data-action="dec" data-type="numeric">−</button>
        <input type="number" class="numeric-input habit-input" data-type="numeric"
               value="${value}" min="0" max="${maxVal}" step="1">
        <button class="step-btn" data-action="inc" data-type="numeric">+</button>
        ${unit ? `<span class="unit-label">${escapeHtml(unit)}</span>` : ''}
      </div>`;
  }

  const currentScore = entry ? (entry.score || 0) : 0;

  item.innerHTML = `
    <div class="habit-info">
      <span class="habit-name">${escapeHtml(habit.name)}</span>
      <span class="habit-score" id="score-${habit.id}">${currentScore > 0 ? '+' + currentScore : ''}</span>
    </div>
    <div class="habit-control">${control}</div>
  `;

  return item;
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Event Handlers ─────────────────────────────────────────────────────────

function setupListeners() {
  const listEl = document.getElementById('habit-list');

  listEl.addEventListener('change', async e => {
    const input = e.target;
    if (!input.classList.contains('habit-input') && input.dataset.type !== 'binary') return;
    if (input.dataset.type === 'binary') {
      await handleBinaryChange(input);
    } else if (input.dataset.type === 'numeric') {
      await handleNumericChange(input);
    }
  });

  listEl.addEventListener('click', async e => {
    const levelPill = e.target.closest('.level-pill');
    if (levelPill) {
      await handleMultiLevelChange(levelPill);
      return;
    }

    const stepBtn = e.target.closest('.step-btn');
    if (stepBtn) {
      const item = stepBtn.closest('.habit-item');
      if (!item) return;
      const numInput = item.querySelector('.numeric-input');
      if (!numInput) return;
      const action = stepBtn.dataset.action;
      const curr = parseInt(numInput.value) || 0;
      const max = parseInt(numInput.max) || 99;
      const min = parseInt(numInput.min) || 0;
      numInput.value = action === 'inc' ? Math.min(curr + 1, max) : Math.max(curr - 1, min);
      await handleNumericChange(numInput);
    }
  });

  listEl.addEventListener('input', async e => {
    if (e.target.dataset.type === 'numeric') {
      await handleNumericChange(e.target);
    }
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('settings/settings.html') });
    window.close();
  });

  document.getElementById('btn-dashboard').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('dashboard/dashboard.html') });
    window.close();
  });

  const goSettings = document.getElementById('btn-go-settings');
  if (goSettings) {
    goSettings.addEventListener('click', () => {
      chrome.tabs.create({ url: chrome.runtime.getURL('settings/settings.html') });
      window.close();
    });
  }
}

async function handleBinaryChange(input) {
  const item = input.closest('.habit-item');
  const habitId = item.dataset.id;
  const habit = _habits.find(h => h.id === habitId);
  if (!habit) return;

  const value = input.checked ? 1 : 0;
  const score = value ? habit.maxScore : 0;
  await updateLog(habitId, value, score);
  updateHabitScoreDisplay(habitId, score);
}

async function handleMultiLevelChange(pill) {
  const item = pill.closest('.habit-item');
  const habitId = item.dataset.id;
  const habit = _habits.find(h => h.id === habitId);
  if (!habit) return;

  const levelIndex = parseInt(pill.dataset.level);
  const score = scoreMultiLevel(habit, levelIndex);

  // Update pill active states
  item.querySelectorAll('.level-pill').forEach((p, i) => {
    p.classList.toggle('active', i === levelIndex);
  });

  await updateLog(habitId, levelIndex, score);
  updateHabitScoreDisplay(habitId, score);
}

async function handleNumericChange(input) {
  const item = input.closest('.habit-item');
  const habitId = item.dataset.id;
  const habit = _habits.find(h => h.id === habitId);
  if (!habit) return;

  const value = Math.max(0, parseInt(input.value) || 0);
  const score = scoreNumeric(habit, value);
  await updateLog(habitId, value, score);
  updateHabitScoreDisplay(habitId, score);
}

async function updateLog(habitId, value, score) {
  _log[habitId] = { value, score };
  _log.totalScore = calculateDailyScore(_habits, _log);
  _log.completedAt = new Date().toISOString();
  await saveDailyLog(_today, _log);
  updateScoreDisplay();

  // Fire-and-forget streak update
  updateAllStreaks(_habits, _settings.timezone).catch(() => {});
}

function updateHabitScoreDisplay(habitId, score) {
  const el = document.getElementById(`score-${habitId}`);
  if (el) el.textContent = score > 0 ? '+' + score : (score < 0 ? score : '');
}

async function updateAchievements() {
  const strip = document.getElementById('achievement-strip');
  const achInfo = await getScoreStreakInfo(_settings.timezone);
  if (!achInfo.current && !achInfo.earned.length) {
    strip.style.display = 'none';
    return;
  }
  strip.style.display = 'flex';
  strip.innerHTML = '';

  if (achInfo.current > 0) {
    const streak = document.createElement('span');
    streak.className = 'strip-streak';
    streak.title = `${achInfo.current} day${achInfo.current !== 1 ? 's' : ''} above target`;
    streak.textContent = `🔥 ${achInfo.current}d streak`;
    strip.appendChild(streak);
  }

  achInfo.earned.forEach(a => {
    const badge = document.createElement('span');
    badge.className = `strip-ach${a.active ? ' strip-ach-active' : ''}`;
    badge.title = `${a.name}: ${a.label}`;
    badge.textContent = a.icon;
    strip.appendChild(badge);
  });
}

function setSyncDot(state) {
  const dot = document.getElementById('sync-dot');
  dot.className = 'sync-dot sync-' + state;
  dot.title = state === 'ok' ? 'File linked' : state === 'error' ? 'Sync error' : 'No file linked';
}

// ── Start ──────────────────────────────────────────────────────────────────

init().catch(console.error);
