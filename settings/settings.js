// settings/settings.js

let editingHabitId = null;
let currentHabitType = 'binary';
let _dragSrcId = null;
let levels = [
  { label: 'None', score: 0 },
  { label: 'Basic', score: 5 },
  { label: 'Full', score: 10 }
];

// ── Init ──────────────────────────────────────────────────────────────────

async function init() {
  await initDB();
  await loadSettings();
  await loadHabits();
  await checkFileStatus();
  setupListeners();

  // Handle pending sync from service worker alarm
  const r = await storageGet(['pendingSyncRequired']);
  if (r.pendingSyncRequired) {
    await attemptPendingSync();
  }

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
      updateSyncStatus(true);
    }
  } catch (e) {
    console.warn('Auto sync failed:', e.message);
  }
}

async function attemptPendingSync() {
  try {
    await saveToFile();
    await storageSet({ pendingSyncRequired: false });
    updateSyncStatus(true);
  } catch (_) {}
}

// ── File Management ────────────────────────────────────────────────────────

async function checkFileStatus() {
  const handle = await getFileHandle();
  const lastSynced = await getLastSynced();

  if (handle) {
    document.getElementById('btn-sync-now').disabled = false;
    document.getElementById('btn-load-file').disabled = false;
    document.getElementById('status-dot').classList.add('connected');
    document.getElementById('status-text').textContent = `File: ${handle.name}`;
    if (lastSynced) {
      document.getElementById('last-sync-row').style.display = 'block';
      document.getElementById('last-sync-time').textContent = new Date(lastSynced).toLocaleString();
    }
  } else {
    document.getElementById('status-dot').classList.remove('connected');
    document.getElementById('status-text').textContent = 'No file selected';
  }
}

function updateSyncStatus(success) {
  const now = new Date().toLocaleString();
  document.getElementById('last-sync-row').style.display = 'block';
  document.getElementById('last-sync-time').textContent = now;
  showToast(success ? 'Synced to file ✓' : 'Sync failed', success ? 'success' : 'error');
}

// ── Settings Load/Save ─────────────────────────────────────────────────────

async function loadSettings() {
  const settings = await getSettings();
  document.getElementById('daily-target').value = settings.dailyTarget || 70;
  document.getElementById('daily-target-val').textContent = settings.dailyTarget || 70;
  document.getElementById('weekly-target').value = settings.weeklyTarget || 490;
  document.getElementById('dark-mode-toggle').checked = settings.darkMode !== false;
  document.getElementById('timezone-select').value = settings.timezone || 'Asia/Kolkata';
  if (settings.darkMode !== false) {
    document.documentElement.classList.add('dark');
  }
}

// ── Habit List ─────────────────────────────────────────────────────────────

async function loadHabits() {
  const habits = await getHabits();
  const listEl = document.getElementById('habit-list');
  const emptyEl = document.getElementById('empty-habits');

  if (habits.length === 0) {
    emptyEl.style.display = 'block';
    // Remove old cards
    listEl.querySelectorAll('.habit-card').forEach(c => c.remove());
    return;
  }
  emptyEl.style.display = 'none';
  listEl.querySelectorAll('.habit-card').forEach(c => c.remove());

  habits.forEach(habit => {
    const card = createHabitCard(habit);
    listEl.appendChild(card);
  });
}

function createHabitCard(habit) {
  const card = document.createElement('div');
  card.className = 'habit-card';
  card.dataset.id = habit.id;
  card.draggable = true;

  const typeLabel = { binary: 'Binary', multilevel: 'Multi-Level', numeric: 'Numeric' }[habit.type] || habit.type;
  const impactBadge = habit.isNegative
    ? '<span class="badge badge-negative">Negative</span>'
    : '<span class="badge badge-positive">Positive</span>';

  card.innerHTML = `
    <div class="drag-handle" title="Drag to reorder">⠿</div>
    <div class="habit-card-info">
      <div class="habit-card-name">${escapeHtml(habit.name)}</div>
      <div class="habit-card-meta">
        <span class="badge badge-type">${typeLabel}</span>
        ${impactBadge}
        <span class="meta-detail">Weight: ${habit.weight}</span>
        <span class="meta-detail">Max: ${habit.maxScore}</span>
      </div>
    </div>
    <div class="habit-card-actions">
      <button class="icon-btn" data-action="edit" data-id="${habit.id}" title="Edit">✏</button>
      <button class="icon-btn icon-btn-danger" data-action="delete" data-id="${habit.id}" title="Delete">✕</button>
    </div>
  `;
  return card;
}

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Modal ──────────────────────────────────────────────────────────────────

function openModal(habit = null) {
  editingHabitId = habit ? habit.id : null;
  document.getElementById('modal-title').textContent = habit ? 'Edit Habit' : 'Add Habit';

  // Reset form
  document.getElementById('habit-name').value = habit ? habit.name : '';
  document.getElementById('habit-weight').value = habit ? habit.weight : 5;
  document.getElementById('habit-maxscore').value = habit ? habit.maxScore : 10;
  document.querySelector(`input[name="impact"][value="${habit && habit.isNegative ? 'negative' : 'positive'}"]`).checked = true;

  // Set type
  currentHabitType = habit ? habit.type : 'binary';
  document.querySelectorAll('.type-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === currentHabitType);
  });
  showTypeConfig(currentHabitType);

  if (habit && habit.type === 'multilevel') {
    levels = habit.levels ? JSON.parse(JSON.stringify(habit.levels)) : getDefaultLevels();
    document.getElementById('distribution-method').value = 'manual';
    renderLevels(false);
  } else {
    levels = getDefaultLevels();
    renderLevels(true);
  }

  if (habit && habit.type === 'numeric' && habit.numericConfig) {
    document.getElementById('numeric-unit').value = habit.numericConfig.unit || '';
    document.getElementById('numeric-min').value = habit.numericConfig.minValue || 0;
    document.getElementById('numeric-max').value = habit.numericConfig.maxValue || 10;
    document.getElementById('numeric-curve').value = habit.numericConfig.scoringCurve || 'linear';
  } else {
    document.getElementById('numeric-unit').value = '';
    document.getElementById('numeric-min').value = 0;
    document.getElementById('numeric-max').value = 10;
    document.getElementById('numeric-curve').value = 'linear';
  }

  document.getElementById('habit-modal-overlay').classList.remove('hidden');
  document.getElementById('habit-name').focus();
}

function closeModal() {
  document.getElementById('habit-modal-overlay').classList.add('hidden');
  editingHabitId = null;
}

function showTypeConfig(type) {
  document.getElementById('binary-config').classList.toggle('hidden', type !== 'binary');
  document.getElementById('multilevel-config').classList.toggle('hidden', type !== 'multilevel');
  document.getElementById('numeric-config').classList.toggle('hidden', type !== 'numeric');
}

function getDefaultLevels() {
  return [
    { label: 'None', score: 0 },
    { label: 'Basic', score: 5 },
    { label: 'Full', score: 10 }
  ];
}

function renderLevels(autoDistribute) {
  const maxScore = parseInt(document.getElementById('habit-maxscore').value) || 10;
  const method = document.getElementById('distribution-method').value;

  if (autoDistribute && method !== 'manual') {
    const scores = distributeScores(levels.length, maxScore, method);
    levels.forEach((l, i) => { l.score = scores[i]; });
  }

  const list = document.getElementById('levels-list');
  list.innerHTML = '';

  levels.forEach((level, idx) => {
    const row = document.createElement('div');
    row.className = 'level-row';
    row.dataset.idx = idx;

    const isNoneLevel = idx === 0;
    const scoreEditable = method === 'manual' && !isNoneLevel;

    row.innerHTML = `
      <span class="level-num">${idx + 1}</span>
      <input type="text" class="form-input level-label-input" value="${escapeHtml(level.label)}"
             placeholder="Level name" data-field="label" data-idx="${idx}"
             ${isNoneLevel ? 'readonly' : ''}>
      <input type="number" class="form-input level-score-input" value="${level.score}"
             data-field="score" data-idx="${idx}"
             min="0" step="0.01"
             ${!scoreEditable ? 'readonly' : ''}>
      ${idx > 1 ? `<button class="icon-btn icon-btn-danger level-del-btn" data-idx="${idx}">✕</button>` : '<span class="level-del-placeholder"></span>'}
    `;
    list.appendChild(row);
  });
}

// ── Save Habit ─────────────────────────────────────────────────────────────

async function saveHabit() {
  const name = document.getElementById('habit-name').value.trim();
  if (!name) { showToast('Please enter a habit name', 'error'); return; }

  const weight = parseInt(document.getElementById('habit-weight').value) || 5;
  const maxScore = parseInt(document.getElementById('habit-maxscore').value) || 10;
  const isNegative = document.querySelector('input[name="impact"]:checked').value === 'negative';

  const habit = {
    id: editingHabitId || generateUUID(),
    name,
    type: currentHabitType,
    weight,
    maxScore,
    isNegative,
    order: 0,
    lastModified: new Date().toISOString(),
    createdAt: editingHabitId ? undefined : new Date().toISOString()
  };

  if (currentHabitType === 'multilevel') {
    // Sync level scores from inputs before saving
    document.querySelectorAll('.level-row').forEach(row => {
      const idx = parseInt(row.dataset.idx);
      const labelInput = row.querySelector('[data-field="label"]');
      const scoreInput = row.querySelector('[data-field="score"]');
      if (labelInput) levels[idx].label = labelInput.value.trim() || `Level ${idx + 1}`;
      if (scoreInput) levels[idx].score = parseFloat(scoreInput.value) || 0;
    });
    if (!levels[0]) levels[0] = { label: 'None', score: 0 };
    levels[0].score = 0; // First level always 0
    habit.levels = levels;
  }

  if (currentHabitType === 'numeric') {
    habit.numericConfig = {
      unit: document.getElementById('numeric-unit').value.trim(),
      minValue: parseInt(document.getElementById('numeric-min').value) || 0,
      maxValue: parseInt(document.getElementById('numeric-max').value) || 10,
      scoringCurve: document.getElementById('numeric-curve').value
    };
  }

  const habits = await getHabits();

  if (editingHabitId) {
    const idx = habits.findIndex(h => h.id === editingHabitId);
    if (idx !== -1) {
      habit.createdAt = habits[idx].createdAt;
      habit.order = habits[idx].order;
      habits[idx] = habit;
    }
  } else {
    habit.order = habits.length;
    habits.push(habit);
  }

  await saveHabits(habits);
  closeModal();
  await loadHabits();
  showToast(editingHabitId ? 'Habit updated' : 'Habit added', 'success');
}

// ── CSV Export ─────────────────────────────────────────────────────────────

async function exportCSV() {
  const habits = await getHabits();
  const allLogs = await getAllDailyLogs();

  const headers = ['date', 'total_score', ...habits.map(h => h.name.replace(/,/g, ';'))];
  const rows = [headers.join(',')];

  const sortedDates = Object.keys(allLogs).sort();
  for (const date of sortedDates) {
    const log = allLogs[date];
    const totalScore = log.totalScore !== undefined ? log.totalScore : '';
    const habitScores = habits.map(h => {
      const entry = log[h.id];
      return entry !== undefined ? (entry.score || 0) : '';
    });
    rows.push([date, totalScore, ...habitScores].join(','));
  }

  const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `phoenix-focus-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ── Event Listeners ────────────────────────────────────────────────────────

function setupListeners() {
  // Drag-and-drop habit reordering
  const habitListEl = document.getElementById('habit-list');

  habitListEl.addEventListener('dragstart', e => {
    const card = e.target.closest('.habit-card');
    if (!card) return;
    _dragSrcId = card.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    setTimeout(() => card.classList.add('dragging'), 0);
  });

  habitListEl.addEventListener('dragover', e => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const card = e.target.closest('.habit-card');
    habitListEl.querySelectorAll('.habit-card').forEach(c => c.classList.remove('drag-over'));
    if (card && card.dataset.id !== _dragSrcId) card.classList.add('drag-over');
  });

  habitListEl.addEventListener('dragleave', e => {
    if (!e.relatedTarget || !e.relatedTarget.closest('#habit-list')) {
      habitListEl.querySelectorAll('.habit-card').forEach(c => c.classList.remove('drag-over'));
    }
  });

  habitListEl.addEventListener('dragend', () => {
    habitListEl.querySelectorAll('.habit-card').forEach(c => c.classList.remove('dragging', 'drag-over'));
    _dragSrcId = null;
  });

  habitListEl.addEventListener('drop', async e => {
    e.preventDefault();
    const card = e.target.closest('.habit-card');
    if (!card || !_dragSrcId || card.dataset.id === _dragSrcId) return;
    const targetId = card.dataset.id;
    const habits = await getHabits();
    const srcIdx = habits.findIndex(h => h.id === _dragSrcId);
    const tgtIdx = habits.findIndex(h => h.id === targetId);
    if (srcIdx === -1 || tgtIdx === -1) return;
    const [moved] = habits.splice(srcIdx, 1);
    habits.splice(tgtIdx, 0, moved);
    habits.forEach((h, i) => { h.order = i; });
    await saveHabits(habits);
    _dragSrcId = null;
    await loadHabits();
  });

  // File management
  document.getElementById('btn-choose-file').addEventListener('click', async () => {
    try {
      const result = await pickAndInitFile();
      await checkFileStatus();
      showToast(`File ${result.action}: ${result.fileName}`, 'success');
    } catch (e) {
      if (e.name !== 'AbortError') showToast('Could not open file: ' + e.message, 'error');
    }
  });

  document.getElementById('btn-sync-now').addEventListener('click', async () => {
    try {
      await saveToFile();
      updateSyncStatus(true);
    } catch (e) {
      showToast('Sync failed: ' + e.message, 'error');
    }
  });

  document.getElementById('btn-load-file').addEventListener('click', async () => {
    try {
      await loadFromFile();
      await loadSettings();
      await loadHabits();
      await checkFileStatus();
      showToast('Data loaded from file', 'success');
    } catch (e) {
      showToast('Load failed: ' + e.message, 'error');
    }
  });

  document.getElementById('btn-export-csv').addEventListener('click', async () => {
    try {
      await exportCSV();
      showToast('CSV exported', 'success');
    } catch (e) {
      showToast('Export failed: ' + e.message, 'error');
    }
  });

  // Targets
  document.getElementById('daily-target').addEventListener('input', e => {
    document.getElementById('daily-target-val').textContent = e.target.value;
  });

  document.getElementById('btn-save-targets').addEventListener('click', async () => {
    const settings = await getSettings();
    settings.dailyTarget = parseInt(document.getElementById('daily-target').value);
    settings.weeklyTarget = parseInt(document.getElementById('weekly-target').value);
    await saveSettings(settings);
    showToast('Targets saved', 'success');
  });

  // Dark mode
  document.getElementById('dark-mode-toggle').addEventListener('change', async e => {
    const settings = await getSettings();
    settings.darkMode = e.target.checked;
    await saveSettings(settings);
    document.documentElement.classList.toggle('dark', settings.darkMode);
  });

  // Timezone
  document.getElementById('timezone-select').addEventListener('change', async e => {
    const settings = await getSettings();
    settings.timezone = e.target.value;
    await saveSettings(settings);
    showToast('Timezone saved', 'success');
  });

  // Add habit button
  document.getElementById('btn-add-habit').addEventListener('click', () => openModal());

  // Modal close buttons
  document.getElementById('btn-modal-close').addEventListener('click', closeModal);
  document.getElementById('btn-cancel-habit').addEventListener('click', closeModal);
  document.getElementById('habit-modal-overlay').addEventListener('click', e => {
    if (e.target === document.getElementById('habit-modal-overlay')) closeModal();
  });

  // Save habit
  document.getElementById('btn-save-habit').addEventListener('click', saveHabit);

  // Type selector
  document.getElementById('type-selector').addEventListener('click', e => {
    const btn = e.target.closest('.type-btn');
    if (!btn) return;
    currentHabitType = btn.dataset.type;
    document.querySelectorAll('.type-btn').forEach(b => b.classList.toggle('active', b === btn));
    showTypeConfig(currentHabitType);
    if (currentHabitType === 'multilevel') renderLevels(true);
  });

  // Distribution method change
  document.getElementById('distribution-method').addEventListener('change', () => {
    renderLevels(true);
  });

  // Max score change — re-distribute
  document.getElementById('habit-maxscore').addEventListener('input', debounce(() => {
    if (currentHabitType === 'multilevel') {
      const method = document.getElementById('distribution-method').value;
      if (method !== 'manual') renderLevels(true);
    }
  }, 300));

  // Add level
  document.getElementById('btn-add-level').addEventListener('click', () => {
    const maxScore = parseInt(document.getElementById('habit-maxscore').value) || 10;
    levels.push({ label: `Level ${levels.length + 1}`, score: maxScore });
    const method = document.getElementById('distribution-method').value;
    renderLevels(method !== 'manual');
  });

  // Level list events (delegation)
  document.getElementById('levels-list').addEventListener('click', e => {
    if (e.target.classList.contains('level-del-btn')) {
      const idx = parseInt(e.target.dataset.idx);
      if (idx > 0) {
        levels.splice(idx, 1);
        const method = document.getElementById('distribution-method').value;
        renderLevels(method !== 'manual');
      }
    }
  });

  document.getElementById('levels-list').addEventListener('input', e => {
    const input = e.target;
    if (!input.dataset.field) return;
    const idx = parseInt(input.dataset.idx);
    if (input.dataset.field === 'label') levels[idx].label = input.value;
    if (input.dataset.field === 'score') levels[idx].score = parseFloat(input.value) || 0;
  });

  // Habit list actions (edit/delete)
  document.getElementById('habit-list').addEventListener('click', async e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const habitId = btn.dataset.id;
    const habits = await getHabits();
    const idx = habits.findIndex(h => h.id === habitId);
    if (idx === -1) return;

    if (action === 'edit') {
      openModal(habits[idx]);
    } else if (action === 'delete') {
      if (!confirm(`Delete "${habits[idx].name}"? This cannot be undone.`)) return;
      habits.splice(idx, 1);
      habits.forEach((h, i) => { h.order = i; });
      await saveHabits(habits);
      await loadHabits();
      showToast('Habit deleted', 'success');
    }
  });

  // Keyboard shortcut: Escape closes modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Enter' && !document.getElementById('habit-modal-overlay').classList.contains('hidden')) {
      const focused = document.activeElement;
      if (focused && (focused.tagName === 'INPUT' || focused.tagName === 'SELECT')) return;
      saveHabit();
    }
  });
}

// ── Toast ──────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast toast-${type}`;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add('hidden'), 3000);
}

// ── Start ──────────────────────────────────────────────────────────────────

init().catch(console.error);
