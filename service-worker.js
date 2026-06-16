// service-worker.js — MV3 background service worker

importScripts('shared/utils.js', 'shared/db.js', 'shared/scoring.js');

chrome.runtime.onInstalled.addListener(async (details) => {
  await initDB();
  chrome.alarms.create('sync-to-file', { periodInMinutes: 240 });
  console.log('Phoenix Focus installed/updated:', details.reason);
});

chrome.runtime.onStartup.addListener(async () => {
  await initDB();
  // Ensure alarm is still registered
  const alarm = await chrome.alarms.get('sync-to-file');
  if (!alarm) {
    chrome.alarms.create('sync-to-file', { periodInMinutes: 240 });
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== 'sync-to-file') return;

  // Try to sync by broadcasting to open extension pages
  // Pages will handle permission grant and call back SYNC_CONFIRMED
  try {
    await broadcastToExtensionPages({ type: 'CHECK_AND_SYNC' });
  } catch (e) {
    // No open pages — mark as pending so next page open picks it up
    await storageSet({ pendingSyncRequired: true });
  }
});

async function broadcastToExtensionPages(message) {
  // Try sending to all extension views open
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, response => {
      if (chrome.runtime.lastError) {
        // No receivers — this is expected when no pages are open
        reject(new Error('No receivers'));
      } else {
        resolve(response);
      }
    });
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SYNC_NOW') {
    saveToFile()
      .then(lastSynced => sendResponse({ ok: true, lastSynced }))
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (message.type === 'GET_LAST_SYNC') {
    getLastSynced()
      .then(ts => sendResponse({ lastSynced: ts }))
      .catch(() => sendResponse({ lastSynced: null }));
    return true;
  }

  if (message.type === 'LOAD_FROM_FILE') {
    loadFromFile()
      .then(() => sendResponse({ ok: true }))
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (message.type === 'SYNC_CONFIRMED') {
    // A page confirmed it will handle the sync
    sendResponse({ ok: true });
    return false;
  }

  if (message.type === 'PING') {
    sendResponse({ ok: true });
    return false;
  }
});
