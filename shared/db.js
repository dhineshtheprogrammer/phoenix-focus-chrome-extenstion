// shared/db.js — storage abstraction layer
// Loaded via <script> tag (pages) or importScripts (service worker)

const DB_NAME = 'PhoenixFocusDB';
const DB_VERSION = 1;
const STORE_FILE_HANDLES = 'fileHandles';
const FILE_HANDLE_KEY = 'mainFile';

const DEFAULT_SETTINGS = {
  dailyTarget: 70,
  weeklyTarget: 490,
  darkMode: true,
  timezone: 'Asia/Kolkata'
};

// ── Promise wrappers for chrome.storage.local ──────────────────────────────

function storageGet(keys) {
  return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}

function storageSet(obj) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set(obj, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
      else resolve();
    });
  });
}

// ── IndexedDB layer ────────────────────────────────────────────────────────

let _idb = null;

function openIndexedDB() {
  if (_idb) return Promise.resolve(_idb);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_FILE_HANDLES)) {
        db.createObjectStore(STORE_FILE_HANDLES);
      }
    };
    req.onsuccess = e => {
      _idb = e.target.result;
      resolve(_idb);
    };
    req.onerror = e => reject(e.target.error);
  });
}

async function getFileHandle() {
  try {
    const db = await openIndexedDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_FILE_HANDLES, 'readonly');
      const req = tx.objectStore(STORE_FILE_HANDLES).get(FILE_HANDLE_KEY);
      req.onsuccess = e => resolve(e.target.result || null);
      req.onerror = e => reject(e.target.error);
    });
  } catch (e) {
    return null;
  }
}

async function setFileHandle(handle) {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILE_HANDLES, 'readwrite');
    const req = tx.objectStore(STORE_FILE_HANDLES).put(handle, FILE_HANDLE_KEY);
    req.onsuccess = () => resolve();
    req.onerror = e => reject(e.target.error);
  });
}

// ── File permission layer ──────────────────────────────────────────────────

async function verifyFilePermission(handle) {
  if (!handle) return false;
  try {
    const opts = { mode: 'readwrite' };
    let perm = await handle.queryPermission(opts);
    if (perm === 'granted') return true;
    if (perm === 'prompt') {
      perm = await handle.requestPermission(opts);
      return perm === 'granted';
    }
    return false;
  } catch (e) {
    return false;
  }
}

// Only callable from a page with user gesture (settings page button click)
async function pickAndInitFile() {
  const handle = await window.showSaveFilePicker({
    suggestedName: 'phoenix-focus-data.json',
    types: [{ description: 'JSON Database', accept: { 'application/json': ['.json'] } }]
  });
  await setFileHandle(handle);

  // If file has content, load it; otherwise write current data
  try {
    const file = await handle.getFile();
    const text = await file.text();
    if (text.trim().length > 0) {
      const parsed = JSON.parse(text);
      if (parsed.version) {
        await _populateStorageFromJSON(parsed);
        return { action: 'loaded', fileName: handle.name };
      }
    }
  } catch (_) {
    // File empty or invalid — write current data
  }
  await saveToFile();
  return { action: 'created', fileName: handle.name };
}

// ── File I/O layer ─────────────────────────────────────────────────────────

async function saveToFile() {
  const handle = await getFileHandle();
  if (!handle) throw new Error('No file selected. Open Settings to choose a data file.');

  const ok = await verifyFilePermission(handle);
  if (!ok) throw new Error('File permission denied. Open Settings to re-authorize.');

  const data = await _buildJSONFromStorage();
  const json = JSON.stringify(data, null, 2);

  const writable = await handle.createWritable();
  await writable.write(json);
  await writable.close();

  const now = new Date().toISOString();
  await storageSet({ 'meta.lastSynced': now });
  return now;
}

async function loadFromFile() {
  const handle = await getFileHandle();
  if (!handle) throw new Error('No file selected.');

  const ok = await verifyFilePermission(handle);
  if (!ok) throw new Error('File permission denied.');

  const file = await handle.getFile();
  const text = await file.text();
  const data = JSON.parse(text);

  if (!data.version) throw new Error('Invalid data file format.');
  await _populateStorageFromJSON(data);
}

async function _buildJSONFromStorage() {
  const raw = await storageGet(['habits', 'dailyLogs', 'settings', 'streaks', 'meta.lastSynced']);
  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    habits: raw.habits || [],
    dailyLogs: raw.dailyLogs || {},
    settings: raw.settings || DEFAULT_SETTINGS,
    streaks: raw.streaks || {},
    meta: {
      lastSynced: new Date().toISOString(),
      version: '1.0'
    }
  };
}

async function _populateStorageFromJSON(data) {
  const toSet = {};
  if (data.habits) toSet.habits = data.habits;
  if (data.dailyLogs) toSet.dailyLogs = data.dailyLogs;
  if (data.settings) toSet.settings = { ...DEFAULT_SETTINGS, ...data.settings };
  if (data.streaks) toSet.streaks = data.streaks;
  if (data.meta) toSet['meta.lastSynced'] = data.meta.lastSynced;
  await storageSet(toSet);
}

// ── chrome.storage CRUD ────────────────────────────────────────────────────

async function initDB() {
  await openIndexedDB();
  const existing = await storageGet(['habits', 'dailyLogs', 'settings', 'streaks']);
  const toSet = {};
  if (!existing.habits) toSet.habits = [];
  if (!existing.dailyLogs) toSet.dailyLogs = {};
  if (!existing.settings) toSet.settings = { ...DEFAULT_SETTINGS };
  if (!existing.streaks) toSet.streaks = {};
  if (Object.keys(toSet).length > 0) await storageSet(toSet);
}

async function getHabits() {
  const r = await storageGet('habits');
  return r.habits || [];
}

async function saveHabits(habits) {
  await storageSet({ habits });
}

async function getDailyLog(dateStr) {
  const r = await storageGet('dailyLogs');
  const logs = r.dailyLogs || {};
  return logs[dateStr] || {};
}

async function saveDailyLog(dateStr, log) {
  const r = await storageGet('dailyLogs');
  const logs = r.dailyLogs || {};
  logs[dateStr] = log;
  await storageSet({ dailyLogs: logs });
}

async function getAllDailyLogs() {
  const r = await storageGet('dailyLogs');
  return r.dailyLogs || {};
}

async function getSettings() {
  const r = await storageGet('settings');
  return { ...DEFAULT_SETTINGS, ...(r.settings || {}) };
}

async function saveSettings(settings) {
  await storageSet({ settings });
}

async function getStreaks() {
  const r = await storageGet('streaks');
  return r.streaks || {};
}

async function saveStreaks(streaks) {
  await storageSet({ streaks });
}

async function getLastSynced() {
  const r = await storageGet('meta.lastSynced');
  return r['meta.lastSynced'] || null;
}

async function hasFileHandle() {
  const handle = await getFileHandle();
  return handle !== null;
}
